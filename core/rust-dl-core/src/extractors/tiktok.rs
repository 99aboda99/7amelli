use std::collections::HashMap;
use async_trait::async_trait;
use regex::Regex;
use reqwest::Client;
use serde_json::Value;

use crate::extractors::Extractor;
use crate::types::{
    DlError, DlResult, ExtractOptions, FormatOption, MediaInfo, Platform, StreamKind,
};

const TIKTOK_DESKTOP_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

pub struct TikTokExtractor {
    url_regex: Regex,
    rehydration_regex: Regex,
}

impl TikTokExtractor {
    pub fn new() -> Self {
        Self {
            url_regex: Regex::new(r"(?i)https?://(?:www\.|m\.|vm\.|vt\.)?tiktok\.com/").unwrap(),
            rehydration_regex: Regex::new(
                r#"(?s)<script[^>]+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)</script>"#,
            )
            .unwrap(),
        }
    }

    pub fn parse_rehydration_html(
        &self,
        html: &str,
        final_url: &str,
        cookie_header: Option<String>,
        user_agent: &str,
    ) -> DlResult<MediaInfo> {
        let json_str = self
            .rehydration_regex
            .captures(html)
            .and_then(|c| c.get(1))
            .map(|m| m.as_str().trim())
            .ok_or_else(|| DlError::ExtractionFailed {
                platform: "tiktok".into(),
                message: "Missing __UNIVERSAL_DATA_FOR_REHYDRATION__ payload".into(),
            })?;

        let root: Value = serde_json::from_str(json_str)?;
        let item = root
            .pointer("/__DEFAULT_SCOPE__/webapp.video-detail/itemInfo/itemStruct")
            .ok_or_else(|| DlError::ExtractionFailed {
                platform: "tiktok".into(),
                message: "TikTok itemStruct not found in hydration JSON".into(),
            })?;

        let id = item
            .get("id")
            .and_then(Value::as_str)
            .unwrap_or("tiktok-video")
            .to_string();
        let title = item
            .get("desc")
            .and_then(Value::as_str)
            .filter(|s| !s.trim().is_empty())
            .unwrap_or("TikTok Video")
            .to_string();
        let uploader = item
            .pointer("/author/nickname")
            .or_else(|| item.pointer("/author/uniqueId"))
            .and_then(Value::as_str)
            .map(ToString::to_string);
        let duration_seconds = item.pointer("/video/duration").and_then(Value::as_u64);
        let thumbnail_url = item
            .pointer("/video/cover")
            .or_else(|| item.pointer("/video/originCover"))
            .and_then(Value::as_str)
            .map(ToString::to_string);

        let mut headers = HashMap::new();
        headers.insert("User-Agent".into(), user_agent.to_string());
        headers.insert("Referer".into(), "https://www.tiktok.com/".into());
        if let Some(cookie) = cookie_header.filter(|c| !c.is_empty()) {
            headers.insert("Cookie".into(), cookie);
        }

        let mut formats = Vec::new();

        if let Some(play_addr) = item.pointer("/video/playAddr").and_then(Value::as_str) {
            if !play_addr.is_empty() {
                formats.push(FormatOption {
                    format_id: "tt-play".into(),
                    label: "HD MP4 (No Watermark)".into(),
                    ext: "mp4".into(),
                    kind: StreamKind::Muxed,
                    url: play_addr.to_string(),
                    paired_audio_url: None,
                    paired_audio_codec: None,
                    video_codec: Some("h264".into()),
                    audio_codec: Some("aac".into()),
                    width: item.pointer("/video/width").and_then(Value::as_u64).map(|v| v as u32),
                    height: item.pointer("/video/height").and_then(Value::as_u64).map(|v| v as u32),
                    fps: None,
                    bitrate_kbps: item.pointer("/video/bitrate").and_then(Value::as_u64).map(|b| b / 1000),
                    filesize_bytes: None,
                    http_headers: headers.clone(),
                });
            }
        }

        if let Some(download_addr) = item.pointer("/video/downloadAddr").and_then(Value::as_str) {
            if !download_addr.is_empty() {
                formats.push(FormatOption {
                    format_id: "tt-download".into(),
                    label: "MP4 (Fallback)".into(),
                    ext: "mp4".into(),
                    kind: StreamKind::Muxed,
                    url: download_addr.to_string(),
                    paired_audio_url: None,
                    paired_audio_codec: None,
                    video_codec: Some("h264".into()),
                    audio_codec: Some("aac".into()),
                    width: item.pointer("/video/width").and_then(Value::as_u64).map(|v| v as u32),
                    height: item.pointer("/video/height").and_then(Value::as_u64).map(|v| v as u32),
                    fps: None,
                    bitrate_kbps: None,
                    filesize_bytes: None,
                    http_headers: headers,
                });
            }
        }

        if formats.is_empty() {
            return Err(DlError::ExtractionFailed {
                platform: "tiktok".into(),
                message: "No TikTok video URLs found".into(),
            });
        }

        Ok(MediaInfo {
            id,
            title,
            uploader,
            duration_seconds,
            thumbnail_url,
            webpage_url: final_url.to_string(),
            platform: Platform::TikTok,
            formats,
            extractor_source: "native-rust".into(),
        })
    }
}

#[async_trait]
impl Extractor for TikTokExtractor {
    fn platform(&self) -> Platform {
        Platform::TikTok
    }

    fn can_handle(&self, url: &str) -> bool {
        self.url_regex.is_match(url)
    }

    async fn extract(
        &self,
        client: &Client,
        url: &str,
        options: &ExtractOptions,
    ) -> DlResult<MediaInfo> {
        let ua = options.user_agent.as_deref().unwrap_or(TIKTOK_DESKTOP_UA);
        let mut req = client
            .get(url)
            .header("User-Agent", ua)
            .header("Referer", "https://www.tiktok.com/");
        if let Some(cookies) = &options.cookies {
            req = req.header("Cookie", cookies);
        }

        let resp = req.send().await?;
        let final_url = resp.url().to_string();

        // Collect Set-Cookie headers to attach to FormatOption.http_headers (prevents 403).
        let mut cookie_parts: Vec<String> = resp
            .headers()
            .get_all(reqwest::header::SET_COOKIE)
            .iter()
            .filter_map(|v| v.to_str().ok())
            .filter_map(|s| s.split(';').next())
            .map(ToString::to_string)
            .collect();
        if let Some(user_cookie) = &options.cookies {
            cookie_parts.push(user_cookie.clone());
        }
        let merged_cookie = if cookie_parts.is_empty() {
            None
        } else {
            Some(cookie_parts.join("; "))
        };

        let html = resp.text().await?;
        self.parse_rehydration_html(&html, &final_url, merged_cookie, ua)
    }
}
