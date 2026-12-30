use std::collections::HashMap;
use serde::{Deserialize, Serialize};
use thiserror::Error;

/// Unified error type for `rust-dl-core`.
#[derive(Debug, Error)]
pub enum DlError {
    #[error("Engine not initialized. Call init_engine() first.")]
    NotInitialized,

    #[error("Invalid URL: {0}")]
    InvalidUrl(String),

    #[error("Unsupported platform or URL: {0}")]
    UnsupportedUrl(String),

    #[error("Extraction failed ({platform}): {message}")]
    ExtractionFailed { platform: String, message: String },

    #[error("Network error: {0}")]
    Network(#[from] reqwest::Error),

    #[error("HTTP error {status}: {message}")]
    HttpStatus { status: u16, message: String },

    #[error("I/O error: {0}")]
    Io(#[from] std::io::Error),

    #[error("JSON parse error: {0}")]
    Json(#[from] serde_json::Error),

    #[error("OTA signature or integrity verification failed: {0}")]
    OtaSecurityError(String),

    #[error("QuickJS sandbox error: {0}")]
    JsRuntimeError(String),

    #[error("Download cancelled")]
    Cancelled,

    #[error("Download task not found: {0}")]
    TaskNotFound(String),

    #[error("Media processing failed: {0}")]
    MediaPipelineError(String),

    #[error("FFmpeg/FFprobe binary missing: {0}")]
    MissingBinary(String),
}

pub type DlResult<T> = Result<T, DlError>;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum Platform {
    YouTube,
    TikTok,
    Instagram,
    Facebook,
    TwitterX,
    Direct,
    Hls,
    Unknown,
}

impl Platform {
    pub fn as_str(&self) -> &'static str {
        match self {
            Platform::YouTube => "youtube",
            Platform::TikTok => "tiktok",
            Platform::Instagram => "instagram",
            Platform::Facebook => "facebook",
            Platform::TwitterX => "twitter",
            Platform::Direct => "direct",
            Platform::Hls => "hls",
            Platform::Unknown => "unknown",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ExtractOptions {
    /// Optional user-supplied cookies (e.g., Instagram `sessionid=...` or Facebook `c_user=...; xs=...`).
    pub cookies: Option<String>,
    /// Optional custom User-Agent override.
    pub user_agent: Option<String>,
    /// Optional proxy URL.
    pub proxy_url: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum StreamKind {
    Muxed,
    VideoOnly,
    AudioOnly,
    Hls,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FormatOption {
    pub format_id: String,
    pub label: String,
    pub ext: String,
    pub kind: StreamKind,
    pub url: String,
    /// Optional paired audio URL for adaptive VideoOnly streams (e.g. YouTube 1080p/4K).
    pub paired_audio_url: Option<String>,
    pub paired_audio_codec: Option<String>,
    pub video_codec: Option<String>,
    pub audio_codec: Option<String>,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub fps: Option<u32>,
    pub bitrate_kbps: Option<u64>,
    pub filesize_bytes: Option<u64>,
    /// Per-format HTTP headers (`Referer`, `Cookie`, `User-Agent`, etc.) forwarded on every download request.
    pub http_headers: HashMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MediaInfo {
    pub id: String,
    pub title: String,
    pub uploader: Option<String>,
    pub duration_seconds: Option<u64>,
    pub thumbnail_url: Option<String>,
    pub webpage_url: String,
    pub platform: Platform,
    pub formats: Vec<FormatOption>,
    /// Source of extraction ("ota-js:<version>" or "native-rust").
    pub extractor_source: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum OutputContainer {
    Mp4,
    Mkv,
    Mp3,
    M4a,
    Opus,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PostProcessOptions {
    pub container: OutputContainer,
    /// Target audio bitrate in kbps when converting to MP3/M4A/OPUS (e.g. 128, 192, 320).
    pub audio_bitrate_kbps: Option<u32>,
    /// Embed metadata tags (title, artist/uploader).
    pub embed_metadata: bool,
    /// Embed cover art thumbnail into output media file.
    pub embed_thumbnail: bool,
    /// Optional path to subtitle file (.srt/.vtt) to embed.
    pub subtitle_path: Option<String>,
    /// Force FFmpeg even when pure-Rust remuxing would be eligible.
    pub force_ffmpeg: bool,
}

impl Default for PostProcessOptions {
    fn default() -> Self {
        Self {
            container: OutputContainer::Mp4,
            audio_bitrate_kbps: Some(192),
            embed_metadata: true,
            embed_thumbnail: true,
            subtitle_path: None,
            force_ffmpeg: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DownloadRequest {
    pub task_id: String,
    pub media_title: String,
    pub uploader: Option<String>,
    pub thumbnail_url: Option<String>,
    pub format: FormatOption,
    pub output_dir: String,
    pub output_filename: Option<String>,
    /// Number of parallel HTTP Range connections (clamped to 1..=8, default 4).
    pub parallel_connections: u8,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum DownloadState {
    Queued,
    Downloading,
    Remuxing,
    Converting,
    Probing,
    Completed,
    Cancelled,
    Failed,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DownloadProgress {
    pub task_id: String,
    pub state: DownloadState,
    /// 0.0 to 100.0
    pub progress_percent: f32,
    pub downloaded_bytes: u64,
    pub total_bytes: Option<u64>,
    pub speed_bytes_per_sec: f64,
    pub eta_seconds: Option<u64>,
    pub output_path: Option<String>,
    pub error_message: Option<String>,
}

/// Callback trait for receiving throttled (~150ms) progress updates across FFI or CLI.
pub trait ProgressListener: Send + Sync {
    fn on_progress(&self, progress: DownloadProgress);
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StreamProbeInfo {
    pub index: u32,
    pub codec_type: String,
    pub codec_name: String,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub bitrate_kbps: Option<u64>,
    pub sample_rate: Option<u32>,
    pub channels: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProbeInfo {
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
    pub streams: Vec<StreamProbeInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OtaUpdateStatus {
    pub updated: bool,
    pub current_version: String,
    pub updated_scripts: Vec<String>,
    pub checked_at_epoch_ms: u64,
}
