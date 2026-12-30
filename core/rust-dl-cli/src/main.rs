use std::sync::Arc;
use clap::{Parser, Subcommand};

use rust_dl_core::types::{
    DownloadProgress, DownloadRequest, ExtractOptions, OutputContainer, PostProcessOptions,
    ProgressListener,
};
use rust_dl_core::DownloadEngine;

#[derive(Parser)]
#[command(name = "rust-dl-cli", about = "Hameli Rust Core CLI for fast local testing")]
struct Cli {
    #[arg(long, default_value = "ffmpeg")]
    ffmpeg: String,
    #[arg(long, default_value = "ffprobe")]
    ffprobe: String,
    #[arg(long, default_value = ".hameli-cache")]
    cache_dir: String,
    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    /// Extract media metadata & formats from a URL
    Extract {
        url: String,
        #[arg(long)]
        cookies: Option<String>,
    },
    /// Download a URL with optional MP4/MKV/MP3/M4A/OPUS post-processing
    Download {
        url: String,
        #[arg(short, long, default_value = "./downloads")]
        output_dir: String,
        #[arg(short, long, default_value = "mp4")]
        format: String,
        #[arg(long, default_value_t = 192)]
        bitrate: u32,
        #[arg(long, default_value_t = 4)]
        connections: u8,
        #[arg(long)]
        cookies: Option<String>,
    },
    /// Inspect a local media file with ffprobe
    Probe { file_path: String },
    /// Check & verify signed OTA extractor updates
    OtaUpdate,
}

struct CliProgress;
impl ProgressListener for CliProgress {
    fn on_progress(&self, p: DownloadProgress) {
        let mb_s = p.speed_bytes_per_sec / (1024.0 * 1024.0);
        println!(
            "[{:?}] {:5.1}% | {:.2} MB/s | {} bytes",
            p.state, p.progress_percent, mb_s, p.downloaded_bytes
        );
    }
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let cli = Cli::parse();
    let engine = DownloadEngine::init_global(cli.cache_dir, cli.ffmpeg, cli.ffprobe)?;

    match cli.command {
        Commands::Extract { url, cookies } => {
            let info = engine
                .extract_media_info(
                    &url,
                    &ExtractOptions {
                        cookies,
                        ..Default::default()
                    },
                )
                .await?;
            println!("{}", serde_json::to_string_pretty(&info)?);
        }
        Commands::Download {
            url,
            output_dir,
            format,
            bitrate,
            connections,
            cookies,
        } => {
            let info = engine
                .extract_media_info(
                    &url,
                    &ExtractOptions {
                        cookies,
                        ..Default::default()
                    },
                )
                .await?;
            let chosen = info
                .formats
                .first()
                .cloned()
                .ok_or("No downloadable formats found")?;

            let container = match format.to_ascii_lowercase().as_str() {
                "mkv" => OutputContainer::Mkv,
                "mp3" => OutputContainer::Mp3,
                "m4a" => OutputContainer::M4a,
                "opus" => OutputContainer::Opus,
                _ => OutputContainer::Mp4,
            };

            let req = DownloadRequest {
                task_id: format!("cli-{}", info.id),
                media_title: info.title,
                uploader: info.uploader,
                thumbnail_url: info.thumbnail_url,
                format: chosen,
                output_dir,
                output_filename: None,
                parallel_connections: connections,
            };
            let pp = PostProcessOptions {
                container,
                audio_bitrate_kbps: Some(bitrate),
                embed_metadata: true,
                embed_thumbnail: true,
                subtitle_path: None,
                force_ffmpeg: false,
            };
            let out_path = engine
                .start_download(req, pp, Arc::new(CliProgress))
                .await?;
            println!("Saved to: {out_path}");
        }
        Commands::Probe { file_path } => {
            let probe = engine.probe_media_file(&file_path).await?;
            println!("{}", serde_json::to_string_pretty(&probe)?);
        }
        Commands::OtaUpdate => {
            let status = engine.check_and_update_extractors().await?;
            println!("{}", serde_json::to_string_pretty(&status)?);
        }
    }

    Ok(())
}
