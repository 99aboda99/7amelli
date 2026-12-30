use std::collections::HashMap;
use async_trait::async_trait;
use m3u8_rs::{parse_playlist_res, Playlist};
use reqwest::Client;

use crate::extractors::Extractor;
use crate::types::{
    DlError, DlResult, ExtractOptions, FormatOption, MediaInfo, Platform, StreamKind,
};

pub struct DirectHlsExtractor;

impl DirectHlsExtractor {
    pub fn new() -> Self {
        Self
    }

    pub fn is_hls_url(url: &str) -> bool {
        let lower = url.to_ascii_lowercase();
        lower.contains(".m3u8")
    }

    pub fn is_direct_media_url(url: &str) -> bool {
        let lower = url.to_ascii_lowercase();
        let path = lower.split('?').next().unwrap_or(&lower);
        path.ends_with(".mp4")
            || path.ends_with(".webm")
            || path.ends_with(".m4a")
            || path.ends_with(".mp3")
            || path.ends_with(".mkv")
    }

    pub fn parse_hls_master(&self, base_url: &str, body: &[u8]) -> DlResult<MediaInfo> {
        let parsed = parse_playlist_res(body).map_err(|e| DlError::ExtractionFailed {
            platform: "hls".into(),
            message: format!("Failed to parse m3u8 playlist: {e:?}"),
        })?;

        let mut formats = Vec::new();
        match parsed {
            Playlist::MasterPlaylist(master) => {
                let base = url::Url::parse(base_url).map_err(|_| DlError::InvalidUrl(base_url.into()))?;
                for (idx, variant) in master.variants.iter().enumerate() {
                    let resolved = base
                        .join(&variant.uri)
                        .map(|u| u.to_string())
                        .unwrap_or_else(|_| variant.uri.clone());
                    let height = variant.resolution.map(|r| r.height as u32);
                    let width = variant.resolution.map(|r| r.width as u32);
                    let bitrate_kbps = Some(variant.bandwidth / 1000);
                    let label = match height {
                        Some(h) => format!("{h}p HLS"),
                        None => format!("HLS Variant #{}", idx + 1),
                    };
                    formats.push(FormatOption {
                        format_id: format!("hls-{idx}"),
                        label,
                        ext: "mp4".into(),
                        kind: StreamKind::Hls,
                        url: resolved,
                        paired_audio_url: None,
                        paired_audio_codec: None,
                        video_codec: variant.codecs.clone(),
                        audio_codec: None,
                        width,
                        height,
                        fps: variant.frame_rate.map(|f| f.round() as u32),
                        bitrate_kbps,
                        filesize_bytes: None,
                        http_headers: HashMap::new(),
                    });
                }
                formats.sort_by(|a, b| b.bitrate_kbps.unwrap_or(0).cmp(&a.bitrate_kbps.unwrap_or(0)));
            }
            Playlist::MediaPlaylist(_) => {
                formats.push(FormatOption {
                    format_id: "hls-media".into(),
                    label: "HLS Stream".into(),
                    ext: "mp4".into(),
                    kind: StreamKind::Hls,
                    url: base_url.to_string(),
                    paired_audio_url: None,
                    paired_audio_codec: None,
                    video_codec: None,
                    audio_codec: None,
                    width: None,
                    height: None,
                    fps: None,
                    bitrate_kbps: None,
                    filesize_bytes: None,
                    http_headers: HashMap::new(),
                });
            }
        }

        Ok(MediaInfo {
            id: "hls-stream".into(),
            title: title_from_url(base_url),
            uploader: None,
            duration_seconds: None,
            thumbnail_url: None,
            webpage_url: base_url.to_string(),
            platform: Platform::Hls,
            formats,
            extractor_source: "native-rust".into(),
        })
    }
}

fn title_from_url(url: &str) -> String {
    url::Url::parse(url)
        .ok()
        .and_then(|u| u.path_segments()?.last().map(ToString::to_string))
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Direct Media".into())
}

#[async_trait]
impl Extractor for DirectHlsExtractor {
    fn platform(&self) -> Platform {
        Platform::Direct
    }

    fn can_handle(&self, url: &str) -> bool {
        Self::is_hls_url(url) || Self::is_direct_media_url(url)
    }

    async fn extract(
        &self,
        client: &Client,
        url: &str,
        _options: &ExtractOptions,
    ) -> DlResult<MediaInfo> {
        if Self::is_hls_url(url) {
            let bytes = client.get(url).send().await?.bytes().await?;
            return self.parse_hls_master(url, &bytes);
        }

        let ext = url
            .split('?')
            .next()
            .and_then(|p| p.rsplit('.').next())
            .unwrap_or("mp4")
            .to_ascii_lowercase();
        let kind = if ext == "m4a" || ext == "mp3" {
            StreamKind::AudioOnly
        } else {
            StreamKind::Muxed
        };

        Ok(MediaInfo {
            id: "direct-media".into(),
            title: title_from_url(url),
            uploader: None,
            duration_seconds: None,
            thumbnail_url: None,
            webpage_url: url.to_string(),
            platform: Platform::Direct,
            formats: vec![FormatOption {
                format_id: "direct-0".into(),
                label: format!("Direct {}", ext.to_uppercase()),
                ext,
                kind,
                url: url.to_string(),
                paired_audio_url: None,
                paired_audio_codec: None,
                video_codec: None,
                audio_codec: None,
                width: None,
                height: None,
                fps: None,
                bitrate_kbps: None,
                filesize_bytes: None,
                http_headers: HashMap::new(),
            }],
            extractor_source: "native-rust".into(),
        })
    }
}
