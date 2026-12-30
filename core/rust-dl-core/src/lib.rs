pub mod downloader;
pub mod extractors;
pub mod media_pipeline;
pub mod ota;
pub mod types;

#[cfg(test)]
mod tests;

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, OnceLock};

use dashmap::DashMap;
use reqwest::Client;
use tokio_util::sync::CancellationToken;

use crate::downloader::{download_hls_stream, download_http_file, ProgressEmitter};
use crate::extractors::HybridExtractorRegistry;
use crate::media_pipeline::{
    is_fast_rust_remux_eligible, probe_media_file as run_probe, remux_mp4_pure_rust,
    run_ffmpeg_pipeline,
};
use crate::ota::OtaUpdater;
use crate::types::{
    DlError, DlResult, DownloadRequest, DownloadState, ExtractOptions, MediaInfo, OtaUpdateStatus,
    OutputContainer, PostProcessOptions, ProbeInfo, ProgressListener, StreamKind,
};

pub struct EngineConfig {
    pub cache_dir: PathBuf,
    pub ffmpeg_path: String,
    pub ffprobe_path: String,
    pub ota_manifest_url: Option<String>,
    pub ota_public_key_hex: Option<String>,
}

pub struct DownloadEngine {
    config: EngineConfig,
    client: Client,
    ota: Arc<OtaUpdater>,
    registry: HybridExtractorRegistry,
    active_tasks: DashMap<String, CancellationToken>,
}

static GLOBAL_ENGINE: OnceLock<Arc<DownloadEngine>> = OnceLock::new();

impl DownloadEngine {
    pub fn new(config: EngineConfig) -> DlResult<Self> {
        std::fs::create_dir_all(&config.cache_dir)?;
        let client = Client::builder()
            .use_rustls_tls()
            .cookie_store(true)
            .redirect(reqwest::redirect::Policy::limited(10))
            .build()?;

        let ota = Arc::new(OtaUpdater::new(
            &config.cache_dir,
            config.ota_manifest_url.clone(),
            config.ota_public_key_hex.clone(),
        ));
        let registry = HybridExtractorRegistry::new(Some(Arc::clone(&ota)));

        Ok(Self {
            config,
            client,
            ota,
            registry,
            active_tasks: DashMap::new(),
        })
    }

    pub fn init_global(cache_dir: String, ffmpeg_path: String, ffprobe_path: String) -> DlResult<Arc<Self>> {
        if let Some(existing) = GLOBAL_ENGINE.get() {
            return Ok(Arc::clone(existing));
        }
        let engine = Arc::new(Self::new(EngineConfig {
            cache_dir: PathBuf::from(cache_dir),
            ffmpeg_path,
            ffprobe_path,
            ota_manifest_url: None,
            ota_public_key_hex: None,
        })?);
        let _ = GLOBAL_ENGINE.set(Arc::clone(&engine));
        Ok(engine)
    }

    pub fn global() -> DlResult<Arc<Self>> {
        GLOBAL_ENGINE
            .get()
            .cloned()
            .ok_or(DlError::NotInitialized)
    }

    pub async fn extract_media_info(
        &self,
        url: &str,
        options: &ExtractOptions,
    ) -> DlResult<MediaInfo> {
        self.registry.extract(&self.client, url, options).await
    }

    pub async fn check_and_update_extractors(&self) -> DlResult<OtaUpdateStatus> {
        self.ota.check_and_update(&self.client).await
    }

    pub fn get_extractors_version(&self) -> String {
        self.ota.current_version()
    }

    pub async fn probe_media_file(&self, file_path: &str) -> DlResult<ProbeInfo> {
        run_probe(&self.config.ffprobe_path, file_path).await
    }

    pub fn cancel_download(&self, task_id: &str) -> DlResult<()> {
        if let Some((_, token)) = self.active_tasks.remove(task_id) {
            token.cancel();
            Ok(())
        } else {
            Err(DlError::TaskNotFound(task_id.to_string()))
        }
    }

    pub async fn start_download(
        &self,
        request: DownloadRequest,
        post_process: PostProcessOptions,
        listener: Arc<dyn ProgressListener>,
    ) -> DlResult<String> {
        let cancel = CancellationToken::new();
        self.active_tasks.insert(request.task_id.clone(), cancel.clone());
        let emitter = ProgressEmitter::new(request.task_id.clone(), Arc::clone(&listener));
        emitter.emit_stage(DownloadState::Queued, 0.0, None, None);

        let result = self
            .execute_download_pipeline(&request, &post_process, &cancel, &emitter)
            .await;

        self.active_tasks.remove(&request.task_id);

        match result {
            Ok(final_path) => {
                let path_str = final_path.to_string_lossy().to_string();
                emitter.emit_stage(DownloadState::Completed, 100.0, Some(path_str.clone()), None);
                Ok(path_str)
            }
            Err(DlError::Cancelled) => {
                emitter.emit_stage(DownloadState::Cancelled, 0.0, None, Some("Cancelled".into()));
                Err(DlError::Cancelled)
            }
            Err(err) => {
                emitter.emit_stage(DownloadState::Failed, 0.0, None, Some(err.to_string()));
                Err(err)
            }
        }
    }

    async fn execute_download_pipeline(
        &self,
        request: &DownloadRequest,
        post_process: &PostProcessOptions,
        cancel: &CancellationToken,
        emitter: &ProgressEmitter,
    ) -> DlResult<PathBuf> {
        let out_dir = PathBuf::from(&request.output_dir);
        tokio::fs::create_dir_all(&out_dir).await?;

        let tmp_dir = self.config.cache_dir.join("tmp").join(&request.task_id);
        tokio::fs::create_dir_all(&tmp_dir).await?;

        let safe_base = sanitize_filename(
            request
                .output_filename
                .as_deref()
                .unwrap_or(&request.media_title),
        );
        let final_ext = match post_process.container {
            OutputContainer::Mp4 => "mp4",
            OutputContainer::Mkv => "mkv",
            OutputContainer::Mp3 => "mp3",
            OutputContainer::M4a => "m4a",
            OutputContainer::Opus => "opus",
        };
        let final_output = out_dir.join(format!("{safe_base}.{final_ext}"));

        // 1. Download primary stream (HLS or chunked HTTP Range)
        let is_hls = request.format.kind == StreamKind::Hls;
        let primary_tmp = if is_hls {
            let ts_path = tmp_dir.join("stream.ts");
            download_hls_stream(
                &self.client,
                &request.format.url,
                &ts_path,
                &request.format.http_headers,
                request.parallel_connections,
                cancel,
                emitter,
            )
            .await?
        } else {
            let p = tmp_dir.join(format!("primary.{}", request.format.ext));
            download_http_file(
                &self.client,
                &request.format.url,
                &p,
                &request.format.http_headers,
                request.parallel_connections,
                cancel,
                emitter,
            )
            .await?
        };

        // 2. Download paired audio stream if adaptive VideoOnly
        let paired_audio_tmp = if let Some(audio_url) = &request.format.paired_audio_url {
            let a_path = tmp_dir.join("paired_audio.m4a");
            Some(
                download_http_file(
                    &self.client,
                    audio_url,
                    &a_path,
                    &request.format.http_headers,
                    request.parallel_connections,
                    cancel,
                    emitter,
                )
                .await?,
            )
        } else {
            None
        };

        // 3. Optional thumbnail download for cover art embedding
        let thumb_tmp = if post_process.embed_thumbnail {
            if let Some(t_url) = &request.thumbnail_url {
                let t_path = tmp_dir.join("cover.jpg");
                download_http_file(
                    &self.client,
                    t_url,
                    &t_path,
                    &HashMap::new(),
                    1,
                    cancel,
                    emitter,
                )
                .await
                .ok()
            } else {
                None
            }
        } else {
            None
        };

        // 4. Hybrid Media Pipeline: Fast Path (Pure-Rust Remuxer) vs Full Power Path (FFmpeg)
        let fast_eligible = is_fast_rust_remux_eligible(
            request.format.video_codec.as_deref(),
            request
                .format
                .paired_audio_codec
                .as_deref()
                .or(request.format.audio_codec.as_deref()),
            post_process,
            is_hls,
        );

        let result_path = if fast_eligible {
            emitter.emit_stage(DownloadState::Remuxing, 25.0, None, None);
            let p_clone = primary_tmp.clone();
            let a_clone = paired_audio_tmp.clone();
            let out_clone = final_output.clone();
            tokio::task::spawn_blocking(move || {
                remux_mp4_pure_rust(&p_clone, a_clone.as_deref(), &out_clone)
            })
            .await
            .map_err(|e| DlError::MediaPipelineError(e.to_string()))??
        } else {
            run_ffmpeg_pipeline(
                &self.config.ffmpeg_path,
                &primary_tmp,
                paired_audio_tmp.as_deref(),
                thumb_tmp.as_deref(),
                &final_output,
                &request.media_title,
                request.uploader.as_deref(),
                None,
                post_process,
                cancel,
                emitter,
            )
            .await?
        };

        // 5. Optional integrity verification via ffprobe if configured
        if !self.config.ffprobe_path.trim().is_empty() {
            emitter.emit_stage(DownloadState::Probing, 95.0, None, None);
            let _ = run_probe(&self.config.ffprobe_path, &result_path.to_string_lossy()).await;
        }

        let _ = tokio::fs::remove_dir_all(&tmp_dir).await;
        Ok(result_path)
    }
}

pub fn sanitize_filename(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' | '\n' | '\r' => '_',
            _ => c,
        })
        .collect();
    let trimmed = cleaned.trim().trim_matches('.');
    if trimmed.is_empty() {
        "hameli_media".to_string()
    } else {
        trimmed.chars().take(120).collect()
    }
}
