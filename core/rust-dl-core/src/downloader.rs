use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

use futures_util::StreamExt;
use m3u8_rs::{parse_playlist_res, Playlist};
use reqwest::header::{HeaderMap, HeaderName, HeaderValue, CONTENT_LENGTH, RANGE};
use reqwest::Client;
use tokio::fs::{self, File, OpenOptions};
use tokio::io::{AsyncSeekExt, AsyncWriteExt, SeekFrom};
use tokio::sync::{Mutex, Semaphore};
use tokio_util::sync::CancellationToken;

use crate::types::{DlError, DlResult, DownloadProgress, DownloadState, ProgressListener};

const PROGRESS_THROTTLE_MS: u64 = 150;
const MIN_CHUNKED_SIZE_BYTES: u64 = 256 * 1024;

pub struct ProgressEmitter {
    task_id: String,
    listener: Arc<dyn ProgressListener>,
    last_emit: Mutex<Instant>,
    started_at: Instant,
}

impl ProgressEmitter {
    pub fn new(task_id: String, listener: Arc<dyn ProgressListener>) -> Self {
        Self {
            task_id,
            listener,
            last_emit: Mutex::new(Instant::now() - Duration::from_millis(PROGRESS_THROTTLE_MS)),
            started_at: Instant::now(),
        }
    }

    pub async fn emit_throttled(
        &self,
        state: DownloadState,
        downloaded: u64,
        total: Option<u64>,
        force: bool,
    ) {
        let mut last = self.last_emit.lock().await;
        if !force && last.elapsed() < Duration::from_millis(PROGRESS_THROTTLE_MS) {
            return;
        }
        *last = Instant::now();
        drop(last);

        let elapsed = self.started_at.elapsed().as_secs_f64().max(0.001);
        let speed = downloaded as f64 / elapsed;
        let percent = match total {
            Some(t) if t > 0 => ((downloaded as f64 / t as f64) * 100.0).clamp(0.0, 100.0) as f32,
            _ => 0.0,
        };
        let eta = match (total, speed > 1.0) {
            (Some(t), true) if t > downloaded => Some(((t - downloaded) as f64 / speed) as u64),
            _ => None,
        };

        self.listener.on_progress(DownloadProgress {
            task_id: self.task_id.clone(),
            state,
            progress_percent: percent,
            downloaded_bytes: downloaded,
            total_bytes: total,
            speed_bytes_per_sec: speed,
            eta_seconds: eta,
            output_path: None,
            error_message: None,
        });
    }

    pub fn emit_stage(&self, state: DownloadState, percent: f32, output_path: Option<String>, error_message: Option<String>) {
        self.listener.on_progress(DownloadProgress {
            task_id: self.task_id.clone(),
            state,
            progress_percent: percent,
            downloaded_bytes: 0,
            total_bytes: None,
            speed_bytes_per_sec: 0.0,
            eta_seconds: None,
            output_path,
            error_message,
        });
    }
}

fn build_header_map(headers: &HashMap<String, String>) -> HeaderMap {
    let mut map = HeaderMap::new();
    for (k, v) in headers {
        if let (Ok(name), Ok(val)) = (
            HeaderName::from_bytes(k.as_bytes()),
            HeaderValue::from_str(v),
        ) {
            map.insert(name, val);
        }
    }
    map
}

/// High-performance async downloader supporting:
/// - Multi-threaded HTTP `Range` chunked downloads (4–8 parallel connections)
/// - `.part` resume support
/// - Parallel HLS `.m3u8` segment downloads
/// - Instant cancellation via `CancellationToken`
/// - Per-format custom `http_headers` forwarding
pub async fn download_http_file(
    client: &Client,
    url: &str,
    dest_path: &Path,
    headers: &HashMap<String, String>,
    parallel_connections: u8,
    cancel: &CancellationToken,
    emitter: &ProgressEmitter,
) -> DlResult<PathBuf> {
    if cancel.is_cancelled() {
        return Err(DlError::Cancelled);
    }

    if let Some(parent) = dest_path.parent() {
        fs::create_dir_all(parent).await?;
    }

    let part_path = PathBuf::from(format!("{}.part", dest_path.display()));
    let header_map = build_header_map(headers);

    // Probe server for Content-Length & Accept-Ranges
    let head_resp = client
        .head(url)
        .headers(header_map.clone())
        .send()
        .await;

    let (total_size, supports_ranges) = match head_resp {
        Ok(resp) if resp.status().is_success() => {
            let len = resp
                .headers()
                .get(CONTENT_LENGTH)
                .and_then(|v| v.to_str().ok())
                .and_then(|s| s.parse::<u64>().ok());
            let ranges = resp
                .headers()
                .get("accept-ranges")
                .and_then(|v| v.to_str().ok())
                .map(|s| s.eq_ignore_ascii_case("bytes"))
                .unwrap_or(false);
            (len, ranges)
        }
        _ => (None, false),
    };

    let connections = parallel_connections.clamp(1, 8) as u64;

    if supports_ranges && connections > 1 && total_size.unwrap_or(0) >= MIN_CHUNKED_SIZE_BYTES {
        let total = total_size.unwrap();
        download_chunked_range(
            client,
            url,
            &part_path,
            header_map,
            total,
            connections,
            cancel,
            emitter,
        )
        .await?;
    } else {
        download_single_stream_with_resume(
            client,
            url,
            &part_path,
            header_map,
            total_size,
            supports_ranges,
            cancel,
            emitter,
        )
        .await?;
    }

    if cancel.is_cancelled() {
        return Err(DlError::Cancelled);
    }

    fs::rename(&part_path, dest_path).await?;
    Ok(dest_path.to_path_buf())
}

async fn download_chunked_range(
    client: &Client,
    url: &str,
    part_path: &Path,
    header_map: HeaderMap,
    total_bytes: u64,
    connections: u64,
    cancel: &CancellationToken,
    emitter: &ProgressEmitter,
) -> DlResult<()> {
    // Pre-allocate .part file
    {
        let file = OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(true)
            .open(part_path)
            .await?;
        file.set_len(total_bytes).await?;
    }

    let chunk_size = (total_bytes + connections - 1) / connections;
    let downloaded = Arc::new(AtomicU64::new(0));
    let mut handles = Vec::new();

    for idx in 0..connections {
        let start = idx * chunk_size;
        if start >= total_bytes {
            break;
        }
        let end = ((idx + 1) * chunk_size - 1).min(total_bytes - 1);

        let client = client.clone();
        let url = url.to_string();
        let path = part_path.to_path_buf();
        let headers = header_map.clone();
        let cancel = cancel.clone();
        let downloaded = Arc::clone(&downloaded);

        handles.push(tokio::spawn(async move {
            let range_val = format!("bytes={start}-{end}");
            let resp = tokio::select! {
                _ = cancel.cancelled() => return Err(DlError::Cancelled),
                r = client.get(&url).headers(headers).header(RANGE, range_val).send() => r?,
            };
            if !resp.status().is_success() {
                return Err(DlError::HttpStatus {
                    status: resp.status().as_u16(),
                    message: format!("Chunk {idx} failed"),
                });
            }

            let mut file = OpenOptions::new().write(true).open(&path).await?;
            file.seek(SeekFrom::Start(start)).await?;
            let mut stream = resp.bytes_stream();

            while let Some(chunk_res) = tokio::select! {
                _ = cancel.cancelled() => return Err(DlError::Cancelled),
                next = stream.next() => next,
            } {
                let chunk = chunk_res?;
                file.write_all(&chunk).await?;
                downloaded.fetch_add(chunk.len() as u64, Ordering::Relaxed);
            }
            file.flush().await?;
            Ok::<(), DlError>(())
        }));
    }

    // Monitor progress while chunks run
    let progress_done = CancellationToken::new();
    let monitor_done = progress_done.clone();
    let monitor_cancel = cancel.clone();
    let monitor_downloaded = Arc::clone(&downloaded);

    let mut first_err: Option<DlError> = None;
    for handle in handles {
        loop {
            if monitor_cancel.is_cancelled() {
                first_err = Some(DlError::Cancelled);
                break;
            }
            if handle.is_finished() {
                match handle.await {
                    Ok(Ok(())) => {}
                    Ok(Err(e)) => {
                        if first_err.is_none() {
                            first_err = Some(e);
                        }
                    }
                    Err(e) => {
                        if first_err.is_none() {
                            first_err = Some(DlError::MediaPipelineError(e.to_string()));
                        }
                    }
                }
                break;
            }
            emitter
                .emit_throttled(
                    DownloadState::Downloading,
                    monitor_downloaded.load(Ordering::Relaxed),
                    Some(total_bytes),
                    false,
                )
                .await;
            tokio::time::sleep(Duration::from_millis(80)).await;
        }
    }
    monitor_done.cancel();

    if let Some(err) = first_err {
        return Err(err);
    }

    emitter
        .emit_throttled(DownloadState::Downloading, total_bytes, Some(total_bytes), true)
        .await;
    Ok(())
}

async fn download_single_stream_with_resume(
    client: &Client,
    url: &str,
    part_path: &Path,
    header_map: HeaderMap,
    known_total: Option<u64>,
    supports_ranges: bool,
    cancel: &CancellationToken,
    emitter: &ProgressEmitter,
) -> DlResult<()> {
    let existing_len = if supports_ranges {
        fs::metadata(part_path).await.map(|m| m.len()).unwrap_or(0)
    } else {
        0
    };

    let mut req = client.get(url).headers(header_map);
    if existing_len > 0 && supports_ranges {
        req = req.header(RANGE, format!("bytes={existing_len}-"));
    }

    let resp = tokio::select! {
        _ = cancel.cancelled() => return Err(DlError::Cancelled),
        r = req.send() => r?,
    };
    if !resp.status().is_success() {
        return Err(DlError::HttpStatus {
            status: resp.status().as_u16(),
            message: "Download request failed".into(),
        });
    }

    let is_partial = resp.status() == reqwest::StatusCode::PARTIAL_CONTENT;
    let total = known_total.or_else(|| {
        resp.content_length()
            .map(|cl| if is_partial { cl + existing_len } else { cl })
    });

    let mut file = if is_partial && existing_len > 0 {
        OpenOptions::new()
            .create(true)
            .append(true)
            .open(part_path)
            .await?
    } else {
        File::create(part_path).await?
    };

    let mut downloaded = if is_partial { existing_len } else { 0 };
    let mut stream = resp.bytes_stream();

    while let Some(chunk_res) = tokio::select! {
        _ = cancel.cancelled() => return Err(DlError::Cancelled),
        next = stream.next() => next,
    } {
        let chunk = chunk_res?;
        file.write_all(&chunk).await?;
        downloaded += chunk.len() as u64;
        emitter
            .emit_throttled(DownloadState::Downloading, downloaded, total, false)
            .await;
    }

    file.flush().await?;
    emitter
        .emit_throttled(DownloadState::Downloading, downloaded, total, true)
        .await;
    Ok(())
}

/// Downloads an HLS `.m3u8` stream in parallel segments and concatenates into a `.ts` file.
pub async fn download_hls_stream(
    client: &Client,
    playlist_url: &str,
    dest_ts_path: &Path,
    headers: &HashMap<String, String>,
    parallel_connections: u8,
    cancel: &CancellationToken,
    emitter: &ProgressEmitter,
) -> DlResult<PathBuf> {
    if cancel.is_cancelled() {
        return Err(DlError::Cancelled);
    }

    let header_map = build_header_map(headers);
    let body = client
        .get(playlist_url)
        .headers(header_map.clone())
        .send()
        .await?
        .bytes()
        .await?;

    let mut media_url = playlist_url.to_string();
    let mut parsed = parse_playlist_res(&body).map_err(|e| {
        DlError::MediaPipelineError(format!("Invalid HLS playlist: {e:?}"))
    })?;

    // If master playlist, select highest bandwidth variant
    if let Playlist::MasterPlaylist(master) = parsed {
        let best = master
            .variants
            .iter()
            .max_by_key(|v| v.bandwidth)
            .ok_or_else(|| DlError::MediaPipelineError("Empty HLS master playlist".into()))?;
        let base = url::Url::parse(playlist_url).map_err(|_| DlError::InvalidUrl(playlist_url.into()))?;
        media_url = base
            .join(&best.uri)
            .map(|u| u.to_string())
            .unwrap_or_else(|_| best.uri.clone());
        let media_bytes = client
            .get(&media_url)
            .headers(header_map.clone())
            .send()
            .await?
            .bytes()
            .await?;
        parsed = parse_playlist_res(&media_bytes)
            .map_err(|e| DlError::MediaPipelineError(format!("Invalid HLS media playlist: {e:?}")))?;
    }

    let media_playlist = match parsed {
        Playlist::MediaPlaylist(mp) => mp,
        _ => return Err(DlError::MediaPipelineError("Expected HLS media playlist".into())),
    };

    let base = url::Url::parse(&media_url).map_err(|_| DlError::InvalidUrl(media_url.clone()))?;
    let segment_urls: Vec<String> = media_playlist
        .segments
        .iter()
        .map(|seg| {
            base.join(&seg.uri)
                .map(|u| u.to_string())
                .unwrap_or_else(|_| seg.uri.clone())
        })
        .collect();

    if segment_urls.is_empty() {
        return Err(DlError::MediaPipelineError("HLS playlist has 0 segments".into()));
    }

    let total_segments = segment_urls.len() as u64;
    let semaphore = Arc::new(Semaphore::new(parallel_connections.clamp(1, 8) as usize));
    let completed = Arc::new(AtomicU64::new(0));
    let mut handles = Vec::with_capacity(segment_urls.len());

    for (idx, seg_url) in segment_urls.into_iter().enumerate() {
        let permit = semaphore
            .clone()
            .acquire_owned()
            .await
            .map_err(|_| DlError::Cancelled)?;
        let client = client.clone();
        let headers = header_map.clone();
        let cancel = cancel.clone();
        let completed = Arc::clone(&completed);

        handles.push(tokio::spawn(async move {
            let _permit = permit;
            let bytes = tokio::select! {
                _ = cancel.cancelled() => return Err(DlError::Cancelled),
                res = client.get(&seg_url).headers(headers).send() => {
                    let resp = res?;
                    if !resp.status().is_success() {
                        return Err(DlError::HttpStatus {
                            status: resp.status().as_u16(),
                            message: format!("HLS segment {idx} failed"),
                        });
                    }
                    resp.bytes().await?
                }
            };
            completed.fetch_add(1, Ordering::Relaxed);
            Ok::<(usize, bytes::Bytes), DlError>((idx, bytes))
        }));
    }

    let mut ordered: Vec<(usize, bytes::Bytes)> = Vec::with_capacity(handles.len());
    for handle in handles {
        let item = handle
            .await
            .map_err(|e| DlError::MediaPipelineError(e.to_string()))??;
        ordered.push(item);
        emitter
            .emit_throttled(
                DownloadState::Downloading,
                completed.load(Ordering::Relaxed),
                Some(total_segments),
                false,
            )
            .await;
    }

    ordered.sort_by_key(|(idx, _)| *idx);
    if let Some(parent) = dest_ts_path.parent() {
        fs::create_dir_all(parent).await?;
    }
    let mut out = File::create(dest_ts_path).await?;
    for (_, seg_bytes) in ordered {
        out.write_all(&seg_bytes).await?;
    }
    out.flush().await?;

    emitter
        .emit_throttled(DownloadState::Downloading, total_segments, Some(total_segments), true)
        .await;
    Ok(dest_ts_path.to_path_buf())
}
