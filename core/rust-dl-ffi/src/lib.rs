use std::collections::HashMap;
use std::sync::Arc;

use rust_dl_core::types::{
    DownloadProgress, DownloadRequest, DownloadState, ExtractOptions, FormatOption, MediaInfo,
    OtaUpdateStatus, OutputContainer, Platform, PostProcessOptions, ProbeInfo, ProgressListener,
    StreamKind, StreamProbeInfo,
};
use rust_dl_core::DownloadEngine;

#[cfg(target_os = "android")]
mod android_jni;

uniffi::setup_scaffolding!();

#[derive(Debug, thiserror::Error, uniffi::Error)]
pub enum FfiDlError {
    #[error("{message}")]
    Error { message: String },
}

impl From<rust_dl_core::types::DlError> for FfiDlError {
    fn from(value: rust_dl_core::types::DlError) -> Self {
        Self::Error {
            message: value.to_string(),
        }
    }
}

#[derive(Debug, Clone, uniffi::Enum)]
pub enum FfiPlatform {
    YouTube,
    TikTok,
    Instagram,
    Facebook,
    TwitterX,
    Direct,
    Hls,
    Unknown,
}

impl From<Platform> for FfiPlatform {
    fn from(p: Platform) -> Self {
        match p {
            Platform::YouTube => Self::YouTube,
            Platform::TikTok => Self::TikTok,
            Platform::Instagram => Self::Instagram,
            Platform::Facebook => Self::Facebook,
            Platform::TwitterX => Self::TwitterX,
            Platform::Direct => Self::Direct,
            Platform::Hls => Self::Hls,
            Platform::Unknown => Self::Unknown,
        }
    }
}

#[derive(Debug, Clone, uniffi::Enum)]
pub enum FfiStreamKind {
    Muxed,
    VideoOnly,
    AudioOnly,
    Hls,
}

impl From<StreamKind> for FfiStreamKind {
    fn from(k: StreamKind) -> Self {
        match k {
            StreamKind::Muxed => Self::Muxed,
            StreamKind::VideoOnly => Self::VideoOnly,
            StreamKind::AudioOnly => Self::AudioOnly,
            StreamKind::Hls => Self::Hls,
        }
    }
}

impl From<FfiStreamKind> for StreamKind {
    fn from(k: FfiStreamKind) -> Self {
        match k {
            FfiStreamKind::Muxed => Self::Muxed,
            FfiStreamKind::VideoOnly => Self::VideoOnly,
            FfiStreamKind::AudioOnly => Self::AudioOnly,
            FfiStreamKind::Hls => Self::Hls,
        }
    }
}

#[derive(Debug, Clone, uniffi::Enum)]
pub enum FfiOutputContainer {
    Mp4,
    Mkv,
    Mp3,
    M4a,
    Opus,
}

impl From<FfiOutputContainer> for OutputContainer {
    fn from(c: FfiOutputContainer) -> Self {
        match c {
            FfiOutputContainer::Mp4 => Self::Mp4,
            FfiOutputContainer::Mkv => Self::Mkv,
            FfiOutputContainer::Mp3 => Self::Mp3,
            FfiOutputContainer::M4a => Self::M4a,
            FfiOutputContainer::Opus => Self::Opus,
        }
    }
}

#[derive(Debug, Clone, uniffi::Enum)]
pub enum FfiDownloadState {
    Queued,
    Downloading,
    Remuxing,
    Converting,
    Probing,
    Completed,
    Cancelled,
    Failed,
}

impl From<DownloadState> for FfiDownloadState {
    fn from(s: DownloadState) -> Self {
        match s {
            DownloadState::Queued => Self::Queued,
            DownloadState::Downloading => Self::Downloading,
            DownloadState::Remuxing => Self::Remuxing,
            DownloadState::Converting => Self::Converting,
            DownloadState::Probing => Self::Probing,
            DownloadState::Completed => Self::Completed,
            DownloadState::Cancelled => Self::Cancelled,
            DownloadState::Failed => Self::Failed,
        }
    }
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiExtractOptions {
    pub cookies: Option<String>,
    pub user_agent: Option<String>,
    pub proxy_url: Option<String>,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiFormatOption {
    pub format_id: String,
    pub label: String,
    pub ext: String,
    pub kind: FfiStreamKind,
    pub url: String,
    pub paired_audio_url: Option<String>,
    pub paired_audio_codec: Option<String>,
    pub video_codec: Option<String>,
    pub audio_codec: Option<String>,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub fps: Option<u32>,
    pub bitrate_kbps: Option<u64>,
    pub filesize_bytes: Option<u64>,
    pub http_headers: HashMap<String, String>,
}

impl From<FormatOption> for FfiFormatOption {
    fn from(f: FormatOption) -> Self {
        Self {
            format_id: f.format_id,
            label: f.label,
            ext: f.ext,
            kind: f.kind.into(),
            url: f.url,
            paired_audio_url: f.paired_audio_url,
            paired_audio_codec: f.paired_audio_codec,
            video_codec: f.video_codec,
            audio_codec: f.audio_codec,
            width: f.width,
            height: f.height,
            fps: f.fps,
            bitrate_kbps: f.bitrate_kbps,
            filesize_bytes: f.filesize_bytes,
            http_headers: f.http_headers,
        }
    }
}

impl From<FfiFormatOption> for FormatOption {
    fn from(f: FfiFormatOption) -> Self {
        Self {
            format_id: f.format_id,
            label: f.label,
            ext: f.ext,
            kind: f.kind.into(),
            url: f.url,
            paired_audio_url: f.paired_audio_url,
            paired_audio_codec: f.paired_audio_codec,
            video_codec: f.video_codec,
            audio_codec: f.audio_codec,
            width: f.width,
            height: f.height,
            fps: f.fps,
            bitrate_kbps: f.bitrate_kbps,
            filesize_bytes: f.filesize_bytes,
            http_headers: f.http_headers,
        }
    }
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiMediaInfo {
    pub id: String,
    pub title: String,
    pub uploader: Option<String>,
    pub duration_seconds: Option<u64>,
    pub thumbnail_url: Option<String>,
    pub webpage_url: String,
    pub platform: FfiPlatform,
    pub formats: Vec<FfiFormatOption>,
    pub extractor_source: String,
}

impl From<MediaInfo> for FfiMediaInfo {
    fn from(m: MediaInfo) -> Self {
        Self {
            id: m.id,
            title: m.title,
            uploader: m.uploader,
            duration_seconds: m.duration_seconds,
            thumbnail_url: m.thumbnail_url,
            webpage_url: m.webpage_url,
            platform: m.platform.into(),
            formats: m.formats.into_iter().map(Into::into).collect(),
            extractor_source: m.extractor_source,
        }
    }
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiPostProcessOptions {
    pub container: FfiOutputContainer,
    pub audio_bitrate_kbps: Option<u32>,
    pub embed_metadata: bool,
    pub embed_thumbnail: bool,
    pub subtitle_path: Option<String>,
    pub force_ffmpeg: bool,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiDownloadRequest {
    pub task_id: String,
    pub media_title: String,
    pub uploader: Option<String>,
    pub thumbnail_url: Option<String>,
    pub format: FfiFormatOption,
    pub output_dir: String,
    pub output_filename: Option<String>,
    pub parallel_connections: u8,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiDownloadProgress {
    pub task_id: String,
    pub state: FfiDownloadState,
    pub progress_percent: f32,
    pub downloaded_bytes: u64,
    pub total_bytes: Option<u64>,
    pub speed_bytes_per_sec: f64,
    pub eta_seconds: Option<u64>,
    pub output_path: Option<String>,
    pub error_message: Option<String>,
}

impl From<DownloadProgress> for FfiDownloadProgress {
    fn from(p: DownloadProgress) -> Self {
        Self {
            task_id: p.task_id,
            state: p.state.into(),
            progress_percent: p.progress_percent,
            downloaded_bytes: p.downloaded_bytes,
            total_bytes: p.total_bytes,
            speed_bytes_per_sec: p.speed_bytes_per_sec,
            eta_seconds: p.eta_seconds,
            output_path: p.output_path,
            error_message: p.error_message,
        }
    }
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiStreamProbeInfo {
    pub index: u32,
    pub codec_type: String,
    pub codec_name: String,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub bitrate_kbps: Option<u64>,
    pub sample_rate: Option<u32>,
    pub channels: Option<u32>,
}

impl From<StreamProbeInfo> for FfiStreamProbeInfo {
    fn from(s: StreamProbeInfo) -> Self {
        Self {
            index: s.index,
            codec_type: s.codec_type,
            codec_name: s.codec_name,
            width: s.width,
            height: s.height,
            bitrate_kbps: s.bitrate_kbps,
            sample_rate: s.sample_rate,
            channels: s.channels,
        }
    }
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiProbeInfo {
    pub file_path: String,
    pub format_name: String,
    pub duration_seconds: f64,
    pub size_bytes: u64,
    pub bitrate_kbps: Option<u64>,
    pub stream_count: u32,
    pub video_codec: Option<String>,
    pub audio_codec: Option<String>,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub streams: Vec<FfiStreamProbeInfo>,
}

impl From<ProbeInfo> for FfiProbeInfo {
    fn from(p: ProbeInfo) -> Self {
        Self {
            file_path: p.file_path,
            format_name: p.format_name,
            duration_seconds: p.duration_seconds,
            size_bytes: p.size_bytes,
            bitrate_kbps: p.bitrate_kbps,
            stream_count: p.stream_count,
            video_codec: p.video_codec,
            audio_codec: p.audio_codec,
            width: p.width,
            height: p.height,
            streams: p.streams.into_iter().map(Into::into).collect(),
        }
    }
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiOtaUpdateStatus {
    pub updated: bool,
    pub current_version: String,
    pub updated_scripts: Vec<String>,
    pub checked_at_epoch_ms: u64,
}

impl From<OtaUpdateStatus> for FfiOtaUpdateStatus {
    fn from(s: OtaUpdateStatus) -> Self {
        Self {
            updated: s.updated,
            current_version: s.current_version,
            updated_scripts: s.updated_scripts,
            checked_at_epoch_ms: s.checked_at_epoch_ms,
        }
    }
}

#[uniffi::export(callback_interface)]
pub trait FfiProgressListener: Send + Sync {
    fn on_progress(&self, progress: FfiDownloadProgress);
}

struct BridgeListener {
    inner: Box<dyn FfiProgressListener>,
}

impl ProgressListener for BridgeListener {
    fn on_progress(&self, progress: DownloadProgress) {
        self.inner.on_progress(progress.into());
    }
}

#[uniffi::export]
pub fn init_engine(
    cache_dir: String,
    ffmpeg_path: String,
    ffprobe_path: String,
) -> Result<(), FfiDlError> {
    DownloadEngine::init_global(cache_dir, ffmpeg_path, ffprobe_path)?;
    Ok(())
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn extract_media_info(
    url: String,
    options: FfiExtractOptions,
) -> Result<FfiMediaInfo, FfiDlError> {
    let engine = DownloadEngine::global()?;
    let info = engine
        .extract_media_info(
            &url,
            &ExtractOptions {
                cookies: options.cookies,
                user_agent: options.user_agent,
                proxy_url: options.proxy_url,
            },
        )
        .await?;
    Ok(info.into())
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn start_download(
    request: FfiDownloadRequest,
    post_process: FfiPostProcessOptions,
    progress_listener: Box<dyn FfiProgressListener>,
) -> Result<String, FfiDlError> {
    let engine = DownloadEngine::global()?;
    let req = DownloadRequest {
        task_id: request.task_id,
        media_title: request.media_title,
        uploader: request.uploader,
        thumbnail_url: request.thumbnail_url,
        format: request.format.into(),
        output_dir: request.output_dir,
        output_filename: request.output_filename,
        parallel_connections: request.parallel_connections,
    };
    let pp = PostProcessOptions {
        container: post_process.container.into(),
        audio_bitrate_kbps: post_process.audio_bitrate_kbps,
        embed_metadata: post_process.embed_metadata,
        embed_thumbnail: post_process.embed_thumbnail,
        subtitle_path: post_process.subtitle_path,
        force_ffmpeg: post_process.force_ffmpeg,
    };
    let listener = Arc::new(BridgeListener {
        inner: progress_listener,
    });
    let out = engine.start_download(req, pp, listener).await?;
    Ok(out)
}

#[uniffi::export]
pub fn cancel_download(task_id: String) -> Result<(), FfiDlError> {
    let engine = DownloadEngine::global()?;
    engine.cancel_download(&task_id)?;
    Ok(())
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn probe_media_file(file_path: String) -> Result<FfiProbeInfo, FfiDlError> {
    let engine = DownloadEngine::global()?;
    let info = engine.probe_media_file(&file_path).await?;
    Ok(info.into())
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn check_and_update_extractors() -> Result<FfiOtaUpdateStatus, FfiDlError> {
    let engine = DownloadEngine::global()?;
    let status = engine.check_and_update_extractors().await?;
    Ok(status.into())
}

#[uniffi::export]
pub fn get_extractors_version() -> Result<String, FfiDlError> {
    let engine = DownloadEngine::global()?;
    Ok(engine.get_extractors_version())
}
