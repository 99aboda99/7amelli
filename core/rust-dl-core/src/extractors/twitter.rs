use std::collections::HashMap;
use async_trait::async_trait;
use regex::Regex;
use reqwest::Client;
use serde_json::Value;

use crate::extractors::Extractor;
use crate::types::{
    DlError, DlResult, ExtractOptions, FormatOption, MediaInfo, Platform, StreamKind,
};

const X_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

pub struct TwitterExtractor {
    url_regex: Regex,
}

impl TwitterExtractor {
    pub fn new() -> Self {
        Self {
            url_regex: Regex::new(
                r"(?i)https?://(?:www\.|mobile\.)?(?:twitter\.com|x\.com)/[^/]+/status/(\d+)",
            )
            .unwrap(),
        }
    }

    pub fn tweet_id(&self, url: &str) -> Option<String> {
        self.url_regex
            .captures(url)
            .and_then(|c| c.get(1))
            .map(|m| m.as_str().to_string())
    }

    /// Parses Twitter Syndication API (`cdn.syndication.twimg.com/tweet-result`) JSON.
    pub fn parse_syndication_json(
        &self,
        tweet_id: &str,
        webpage_url: &str,
        json: &Value,
        user_agent: &str,
    ) -> DlResult<MediaInfo> {
        let title = json
            .get("text")
            .and_then(Value::as_str)
            .unwrap_or("X Video")
            .to_string();
        let uploader = json
            .pointer("/user/screen_name")
            .or_else(|| json.pointer("/user/name"))
            .and_then(Value::as_str)
            .map(|s| format!("@{s}"));
        let thumbnail_url = json
            .pointer("/video/poster")
            .or_else(|| json.pointer("/mediaDetails/0/media_url_https"))
            .and_then(Value::as_str)
            .map(ToString::to_string);
        let duration_seconds = json
            .pointer("/video/durationMs")
            .and_then(Value::as_u64)
            .map(|ms| ms / 1000);

        let mut headers = HashMap::new();
        headers.insert("User-Agent".into(), user_agent.to_string());
        headers.insert("Referer".into(), "https://x.com/".into());

        let variants = json
            .pointer("/video/variants")
            .or_else(|| json.pointer("/mediaDetails/0/video_info/variants"))
            .and_then(Value::as_array)
            .ok_or_else(|| DlError::ExtractionFailed {
                platform: "twitter".into(),
                message: "No video variants found in tweet".into(),
            })?;

        let mut formats = Vec::new();
        for (idx, v) in variants.iter().enumerate() {
            let Some(src) = v.get("src").or_else(|| v.get("url")).and_then(Value::as_str) else {
                continue;
            };
            let content_type = v
                .get("type")
                .or_else(|| v.get("content_type"))
                .and_then(Value::as_str)
                .unwrap_or("");
            let bitrate = v.get("bitrate").and_then(Value::as_u64).map(|b| b / 1000);

            if content_type.contains("mpegURL") || src.contains(".m3u8") {
                formats.push(FormatOption {
                    format_id: format!("x-hls-{idx}"),
                    label: "HLS Stream".into(),
                    ext: "mp4".into(),
                    kind: StreamKind::Hls,
                    url: src.to_string(),
                    paired_audio_url: None,
                    paired_audio_codec: None,
                    video_codec: None,
                    audio_codec: None,
                    width: None,
                    height: None,
                    fps: None,
                    bitrate_kbps: bitrate,
                    filesize_bytes: None,
                    http_headers: headers.clone(),
                });
            } else if content_type.contains("mp4") || src.contains(".mp4") {
                let height = parse_height_from_url(src);
                let label = match (height, bitrate) {
                    (Some(h), Some(br)) => format!("{h}p MP4 ({br}kbps)"),
                    (Some(h), None) => format!("{h}p MP4"),
                    (None, Some(br)) => format!("MP4 ({br}kbps)"),
                    (None, None) => "MP4".into(),
                };
                formats.push(FormatOption {
                    format_id: format!("x-mp4-{idx}"),
                    label,
                    ext: "mp4".into(),
                    kind: StreamKind::Muxed,
                    url: src.to_string(),
                    paired_audio_url: None,
                    paired_audio_codec: None,
                    video_codec: Some("h264".into()),
                    audio_codec: Some("aac".into()),
                    width: None,
                    height,
                    fps: None,
                    bitrate_kbps: bitrate,
                    filesize_bytes: None,
                    http_headers: headers.clone(),
                });
            }
        }

        // Sort by bitrate descending
        formats.sort_by(|a, b| b.bitrate_kbps.unwrap_or(0).cmp(&a.bitrate_kbps.unwrap_or(0)));

        if formats.is_empty() {
            return Err(DlError::ExtractionFailed {
                platform: "twitter".into(),
                message: "No supported MP4 or HLS variants in tweet".into(),
            });
        }

        Ok(MediaInfo {
            id: tweet_id.to_string(),
            title,
            uploader,
            duration_seconds,
            thumbnail_url,
            webpage_url: webpage_url.to_string(),
            platform: Platform::TwitterX,
            formats,
            extractor_source: "native-rust".into(),
        })
    }
}

fn parse_height_from_url(url: &str) -> Option<u32> {
    let re = Regex::new(r"/(\d+)x(\d+)/").ok()?;
    re.captures(url)
        .and_then(|c| c.get(2))
        .and_then(|m| m.as_str().parse::<u32>().ok())
}

#[async_trait]
impl Extractor for TwitterExtractor {
    fn platform(&self) -> Platform {
        Platform::TwitterX
    }

    fn can_handle(&self, url: &str) -> bool {
        self.tweet_id(url).is_some()
    }

    async fn extract(
        &self,
        client: &Client,
        url: &str,
        options: &ExtractOptions,
    ) -> DlResult<MediaInfo> {
        let tweet_id = self
            .tweet_id(url)
            .ok_or_else(|| DlError::InvalidUrl(url.into()))?;
        let ua = options.user_agent.as_deref().unwrap_or(X_UA);

        // Primary path: Twitter Syndication API
        let syndication_url = format!(
            "https://cdn.syndication.twimg.com/tweet-result?id={tweet_id}&lang=en&token=4c2mmul6mnh"
        );
        let resp = client
            .get(&syndication_url)
            .header("User-Agent", ua)
            .send()
            .await?;

        if resp.status().is_success() {
            let json: Value = resp.json().await?;
            return self.parse_syndication_json(&tweet_id, url, &json, ua);
        }

        Err(DlError::HttpStatus {
            status: resp.status().as_u16(),
            message: "Twitter Syndication API failed".into(),
        })
    }
}
