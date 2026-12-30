use std::fs::File;
use std::io::{BufReader, BufWriter};
use std::path::{Path, PathBuf};
use std::process::Stdio;

use serde_json::Value;
use tokio::io::{AsyncBufReadExt, BufReader as TokioBufReader};
use tokio::process::Command;
use tokio_util::sync::CancellationToken;

use crate::downloader::ProgressEmitter;
use crate::types::{
    DlError, DlResult, DownloadState, OutputContainer, PostProcessOptions, ProbeInfo,
    StreamProbeInfo,
};

/// Determines whether the Fast Path (Pure-Rust MP4 Remuxer) can be used with zero re-encoding.
pub fn is_fast_rust_remux_eligible(
    video_codec: Option<&str>,
    audio_codec: Option<&str>,
    opts: &PostProcessOptions,
    is_hls: bool,
) -> bool {
    if opts.force_ffmpeg || is_hls || opts.container != OutputContainer::Mp4 {
        return false;
    }
    if opts.subtitle_path.is_some() || opts.embed_thumbnail {
        return false;
    }
    let v_ok = video_codec.map_or(true, |c| {
        let l = c.to_ascii_lowercase();
        l.contains("avc") || l.contains("h264") || l.contains("av01") || l.contains("av1") || l.contains("hevc")
    });
    let a_ok = audio_codec.map_or(true, |c| {
        let l = c.to_ascii_lowercase();
        l.contains("mp4a") || l.contains("aac")
    });
    v_ok && a_ok
}

/// Fast Path: Pure-Rust MP4 remuxer combining compatible video + audio MP4 tracks without re-encoding.
pub fn remux_mp4_pure_rust(
    video_path: &Path,
    audio_path: Option<&Path>,
    output_path: &Path,
) -> DlResult<PathBuf> {
    // If single muxed MP4 file and no separate audio track, fast-copy directly.
    if audio_path.is_none() {
        std::fs::copy(video_path, output_path)?;
        return Ok(output_path.to_path_buf());
    }

    let video_file = File::open(video_path)?;
    let video_size = video_file.metadata()?.len();
    let mut video_reader = mp4::Mp4Reader::read_header(BufReader::new(video_file), video_size)
        .map_err(|e| DlError::MediaPipelineError(format!("MP4 video read failed: {e}")))?;

    let audio_p = audio_path.unwrap();
    let audio_file = File::open(audio_p)?;
    let audio_size = audio_file.metadata()?.len();
    let mut audio_reader = mp4::Mp4Reader::read_header(BufReader::new(audio_file), audio_size)
        .map_err(|e| DlError::MediaPipelineError(format!("MP4 audio read failed: {e}")))?;

    let out_file = File::create(output_path)?;
    let mp4_config = mp4::Mp4Config {
        major_brand: video_reader.ftyp.major_brand,
        minor_version: video_reader.ftyp.minor_version,
        compatible_brands: video_reader.ftyp.compatible_brands.clone(),
        timescale: video_reader.timescale(),
    };
    let mut writer = mp4::Mp4Writer::write_start(BufWriter::new(out_file), &mp4_config)
        .map_err(|e| DlError::MediaPipelineError(format!("MP4 writer init failed: {e}")))?;

    // Copy video track(s)
    let mut next_track_id = 1u32;
    let video_track_ids: Vec<u32> = video_reader.tracks().keys().copied().collect();
    for tid in video_track_ids {
        let track = &video_reader.tracks()[&tid];
        let media_conf = match track.media_type() {
            Ok(mp4::MediaType::H264) => mp4::MediaConfig::AvcConfig(mp4::AvcConfig {
                width: track.width(),
                height: track.height(),
                seq_param_set: track.sequence_parameter_set().unwrap_or(&[]).to_vec(),
                pic_param_set: track.picture_parameter_set().unwrap_or(&[]).to_vec(),
            }),
            _ => continue,
        };
        let conf = mp4::TrackConfig {
            track_type: mp4::TrackType::Video,
            timescale: track.timescale(),
            language: track.language().to_string(),
            media_conf,
        };
        writer
            .add_track(&conf)
            .map_err(|e| DlError::MediaPipelineError(format!("Add video track failed: {e}")))?;

        let sample_count = track.sample_count();
        for sample_id in 1..=sample_count {
            if let Ok(Some(sample)) = video_reader.read_sample(tid, sample_id) {
                writer
                    .write_sample(next_track_id, &sample)
                    .map_err(|e| DlError::MediaPipelineError(format!("Write video sample failed: {e}")))?;
            }
        }
        next_track_id += 1;
    }

    // Copy audio track(s)
    let audio_track_ids: Vec<u32> = audio_reader.tracks().keys().copied().collect();
    for tid in audio_track_ids {
        let track = &audio_reader.tracks()[&tid];
        let media_conf = match track.media_type() {
            Ok(mp4::MediaType::AAC) => mp4::MediaConfig::AacConfig(mp4::AacConfig {
                bitrate: track.bitrate(),
                profile: track.audio_profile().unwrap_or(mp4::AudioObjectType::AacLowComplexity),
                freq_index: track.sample_freq_index().unwrap_or(mp4::SampleFreqIndex::Freq44100),
                chan_conf: track.channel_config().unwrap_or(mp4::ChannelConfig::Stereo),
            }),
            _ => continue,
        };
        let conf = mp4::TrackConfig {
            track_type: mp4::TrackType::Audio,
            timescale: track.timescale(),
            language: track.language().to_string(),
            media_conf,
        };
        writer
            .add_track(&conf)
            .map_err(|e| DlError::MediaPipelineError(format!("Add audio track failed: {e}")))?;

        let sample_count = track.sample_count();
        for sample_id in 1..=sample_count {
            if let Ok(Some(sample)) = audio_reader.read_sample(tid, sample_id) {
                writer
                    .write_sample(next_track_id, &sample)
                    .map_err(|e| DlError::MediaPipelineError(format!("Write audio sample failed: {e}")))?;
            }
        }
        next_track_id += 1;
    }

    writer
        .write_end()
        .map_err(|e| DlError::MediaPipelineError(format!("MP4 finalize failed: {e}")))?;

    Ok(output_path.to_path_buf())
}

/// Parses a single `ffmpeg -progress pipe:1` line (`out_time_us=...` or `out_time_ms=...`) into seconds.
pub fn parse_ffmpeg_progress_line(line: &str) -> Option<f64> {
    let trimmed = line.trim();
    if let Some(val) = trimmed.strip_prefix("out_time_us=") {
        return val.parse::<f64>().ok().map(|us| us / 1_000_000.0);
    }
    if let Some(val) = trimmed.strip_prefix("out_time_ms=") {
        return val.parse::<f64>().ok().map(|us| us / 1_000_000.0);
    }
    None
}

/// Full Power Path: Runs `ffmpeg` with `-progress pipe:1` for audio conversion (MP3/M4A/OPUS),
/// complex container muxing (MKV/VP9/HLS), subtitle embedding, metadata, and cover art thumbnails.
#[allow(clippy::too_many_arguments)]
pub async fn run_ffmpeg_pipeline(
    ffmpeg_path: &str,
    video_or_input: &Path,
    audio_input: Option<&Path>,
    thumbnail_path: Option<&Path>,
    output_path: &Path,
    title: &str,
    uploader: Option<&str>,
    duration_seconds: Option<f64>,
    opts: &PostProcessOptions,
    cancel: &CancellationToken,
    emitter: &ProgressEmitter,
) -> DlResult<PathBuf> {
    if ffmpeg_path.trim().is_empty() {
        return Err(DlError::MissingBinary("ffmpeg_path is not configured".into()));
    }

    let mut args: Vec<String> = vec![
        "-y".into(),
        "-hide_banner".into(),
        "-loglevel".into(),
        "error".into(),
        "-progress".into(),
        "pipe:1".into(),
        "-i".into(),
        video_or_input.to_string_lossy().to_string(),
    ];

    let mut next_input_idx = 1usize;
    let audio_idx = audio_input.map(|p| {
        args.push("-i".into());
        args.push(p.to_string_lossy().to_string());
        let idx = next_input_idx;
        next_input_idx += 1;
        idx
    });

    let thumb_idx = if opts.embed_thumbnail {
        thumbnail_path.map(|p| {
            args.push("-i".into());
            args.push(p.to_string_lossy().to_string());
            let idx = next_input_idx;
            next_input_idx += 1;
            idx
        })
    } else {
        None
    };

    let sub_idx = opts.subtitle_path.as_ref().map(|sub| {
        args.push("-i".into());
        args.push(sub.clone());
        let idx = next_input_idx;
        next_input_idx += 1;
        idx
    });

    let is_audio_only = matches!(
        opts.container,
        OutputContainer::Mp3 | OutputContainer::M4a | OutputContainer::Opus
    );

    if is_audio_only {
        if let Some(a_idx) = audio_idx {
            args.extend(["-map".into(), format!("{a_idx}:a:0")]);
        } else {
            args.extend(["-map".into(), "0:a:0".into()]);
        }

        let bitrate = format!("{}k", opts.audio_bitrate_kbps.unwrap_or(192));
        match opts.container {
            OutputContainer::Mp3 => {
                if let Some(t_idx) = thumb_idx {
                    args.extend([
                        "-map".into(),
                        format!("{t_idx}:v:0"),
                        "-c:v".into(),
                        "mjpeg".into(),
                        "-disposition:v:0".into(),
                        "attached_pic".into(),
                        "-id3v2_version".into(),
                        "3".into(),
                    ]);
                }
                args.extend(["-c:a".into(), "libmp3lame".into(), "-b:a".into(), bitrate]);
            }
            OutputContainer::M4a => {
                if let Some(t_idx) = thumb_idx {
                    args.extend([
                        "-map".into(),
                        format!("{t_idx}:v:0"),
                        "-c:v".into(),
                        "mjpeg".into(),
                        "-disposition:v:0".into(),
                        "attached_pic".into(),
                    ]);
                }
                args.extend(["-c:a".into(), "aac".into(), "-b:a".into(), bitrate]);
            }
            OutputContainer::Opus => {
                args.extend(["-c:a".into(), "libopus".into(), "-b:a".into(), bitrate]);
            }
            _ => {}
        }
    } else {
        args.extend(["-map".into(), "0:v:0?".into()]);
        if let Some(a_idx) = audio_idx {
            args.extend(["-map".into(), format!("{a_idx}:a:0?")]);
        } else {
            args.extend(["-map".into(), "0:a:0?".into()]);
        }
        if let Some(s_idx) = sub_idx {
            args.extend(["-map".into(), format!("{s_idx}:s:0")]);
        }
        if let Some(t_idx) = thumb_idx {
            args.extend([
                "-map".into(),
                format!("{t_idx}:v:0"),
                "-disposition:v:1".into(),
                "attached_pic".into(),
            ]);
        }
        args.extend(["-c".into(), "copy".into()]);
        if opts.container == OutputContainer::Mp4 {
            args.extend(["-movflags".into(), "+faststart".into()]);
        }
    }

    if opts.embed_metadata {
        args.extend(["-metadata".into(), format!("title={title}")]);
        if let Some(artist) = uploader {
            args.extend(["-metadata".into(), format!("artist={artist}")]);
        }
    }

    args.push(output_path.to_string_lossy().to_string());

    let stage = if is_audio_only {
        DownloadState::Converting
    } else {
        DownloadState::Remuxing
    };
    emitter.emit_stage(stage, 0.0, None, None);

    let mut child = Command::new(ffmpeg_path)
        .args(&args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| DlError::MissingBinary(format!("Failed to spawn ffmpeg ({ffmpeg_path}): {e}")))?;

    let stdout = child.stdout.take();
    let total_dur = duration_seconds.unwrap_or(0.0);

    if let Some(out) = stdout {
        let mut lines = TokioBufReader::new(out).lines();
        loop {
            tokio::select! {
                _ = cancel.cancelled() => {
                    let _ = child.kill().await;
                    return Err(DlError::Cancelled);
                }
                line_res = lines.next_line() => {
                    match line_res {
                        Ok(Some(line)) => {
                            if let Some(secs) = parse_ffmpeg_progress_line(&line) {
                                let pct = if total_dur > 0.0 {
                                    ((secs / total_dur) * 100.0).clamp(0.0, 99.0) as f32
                                } else {
                                    50.0
                                };
                                emitter.emit_stage(stage, pct, None, None);
                            }
                        }
                        Ok(None) => break,
                        Err(_) => break,
                    }
                }
            }
        }
    }

    let status = child.wait().await?;
    if !status.success() {
        return Err(DlError::MediaPipelineError(format!(
            "ffmpeg exited with code {:?}",
            status.code()
        )));
    }

    emitter.emit_stage(stage, 100.0, Some(output_path.to_string_lossy().to_string()), None);
    Ok(output_path.to_path_buf())
}

/// Parses `ffprobe -v quiet -print_format json -show_format -show_streams` JSON into `ProbeInfo`.
pub fn parse_ffprobe_json(file_path: &str, json_str: &str) -> DlResult<ProbeInfo> {
    let root: Value = serde_json::from_str(json_str)?;
    let fmt = root.get("format").unwrap_or(&Value::Null);

    let format_name = fmt
        .get("format_name")
        .and_then(Value::as_str)
        .unwrap_or("unknown")
        .to_string();
    let duration_seconds = fmt
        .get("duration")
        .and_then(Value::as_str)
        .and_then(|s| s.parse::<f64>().ok())
        .unwrap_or(0.0);
    let size_bytes = fmt
        .get("size")
        .and_then(Value::as_str)
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(0);
    let bitrate_kbps = fmt
        .get("bit_rate")
        .and_then(Value::as_str)
        .and_then(|s| s.parse::<u64>().ok())
        .map(|b| b / 1000);

    let mut streams = Vec::new();
    let mut video_codec = None;
    let mut audio_codec = None;
    let mut width = None;
    let mut height = None;

    if let Some(arr) = root.get("streams").and_then(Value::as_array) {
        for s in arr {
            let codec_type = s
                .get("codec_type")
                .and_then(Value::as_str)
                .unwrap_or("unknown")
                .to_string();
            let codec_name = s
                .get("codec_name")
                .and_then(Value::as_str)
                .unwrap_or("unknown")
                .to_string();
            let w = s.get("width").and_then(Value::as_u64).map(|v| v as u32);
            let h = s.get("height").and_then(Value::as_u64).map(|v| v as u32);
            let sr = s
                .get("sample_rate")
                .and_then(Value::as_str)
                .and_then(|v| v.parse::<u32>().ok());
            let ch = s.get("channels").and_then(Value::as_u64).map(|v| v as u32);
            let br = s
                .get("bit_rate")
                .and_then(Value::as_str)
                .and_then(|v| v.parse::<u64>().ok())
                .map(|b| b / 1000);

            if codec_type == "video" && video_codec.is_none() {
                video_codec = Some(codec_name.clone());
                width = w;
                height = h;
            }
            if codec_type == "audio" && audio_codec.is_none() {
                audio_codec = Some(codec_name.clone());
            }

            streams.push(StreamProbeInfo {
                index: s.get("index").and_then(Value::as_u64).unwrap_or(0) as u32,
                codec_type,
                codec_name,
                width: w,
                height: h,
                bitrate_kbps: br,
                sample_rate: sr,
                channels: ch,
            });
        }
    }

    Ok(ProbeInfo {
        file_path: file_path.to_string(),
        format_name,
        duration_seconds,
        size_bytes,
        bitrate_kbps,
        stream_count: streams.len() as u32,
        video_codec,
        audio_codec,
        width,
        height,
        streams,
    })
}

/// Runs `ffprobe -v quiet -print_format json -show_format -show_streams <file_path>`.
pub async fn probe_media_file(ffprobe_path: &str, file_path: &str) -> DlResult<ProbeInfo> {
    if ffprobe_path.trim().is_empty() {
        return Err(DlError::MissingBinary("ffprobe_path is not configured".into()));
    }

    let output = Command::new(ffprobe_path)
        .args([
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
            file_path,
        ])
        .output()
        .await
        .map_err(|e| DlError::MissingBinary(format!("Failed to execute ffprobe ({ffprobe_path}): {e}")))?;

    if !output.status.success() {
        return Err(DlError::MediaPipelineError(format!(
            "ffprobe failed for {file_path}: {}",
            String::from_utf8_lossy(&output.stderr)
        )));
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    parse_ffprobe_json(file_path, &stdout)
}
