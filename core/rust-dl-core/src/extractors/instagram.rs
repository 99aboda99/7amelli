use std::collections::HashMap;
use async_trait::async_trait;
use regex::Regex;
use reqwest::Client;
use serde_json::Value;

use crate::extractors::Extractor;
use crate::types::{
    DlError, DlResult, ExtractOptions, FormatOption, MediaInfo, Platform, StreamKind,
};

const IG_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

pub struct InstagramExtractor {
    url_regex: Regex,
    video_url_regex: Regex,
    title_regex: Regex,
    thumb_regex: Regex,
}

impl InstagramExtractor {
    pub fn new() -> Self {
        Self {
            url_regex: Regex::new(
                r"(?i)https?://(?:www\.)?instagram\.com/(?:reel|reels|p|tv)/([A-Za-z0-9_-]+)",
            )
            .unwrap(),
            video_url_regex: Regex::new(r#""video_url"\s*:\s*"([^"]+)""#).unwrap(),
            title_regex: Regex::new(r#""caption"\s*:\s*"([^"]+)""#).unwrap(),
            thumb_regex: Regex::new(r#""display_url"\s*:\s*"([^"]+)""#).unwrap(),
        }
    }

    pub fn shortcode(&self, url: &str) -> Option<String> {
        self.url_regex
            .captures(url)
            .and_then(|c| c.get(1))
            .map(|m| m.as_str().to_string())
    }

    pub fn parse_embed_or_graphql(
        &self,
        shortcode: &str,
        webpage_url: &str,
        body: &str,
        user_agent: &str,
        cookies: Option<&str>,
    ) -> DlResult<MediaInfo> {
        let mut headers = HashMap::new();
        headers.insert("User-Agent".into(), user_agent.to_string());
        headers.insert("Referer".into(), "https://www.instagram.com/".into());
        if let Some(c) = cookies {
            headers.insert("Cookie".into(), c.to_string());
        }

        // Try JSON GraphQL shape first
        if let Ok(json) = serde_json::from_str::<Value>(body) {
            let media = json
                .pointer("/data/xdt_shortcode_media")
                .or_else(|| json.pointer("/graphql/shortcode_media"))
                .or_else(|| json.pointer("/items/0"));

            if let Some(m) = media {
                let video_url = m
                    .get("video_url")
                    .and_then(Value::as_str)
                    .or_else(|| m.pointer("/video_versions/0/url").and_then(Value::as_str));

                if let Some(vurl) = video_url {
                    let title = m
                        .pointer("/edge_media_to_caption/edges/0/node/text")
                        .or_else(|| m.pointer("/caption/text"))
                        .and_then(Value::as_str)
                        .unwrap_or("Instagram Reel")
                        .to_string();
                    let uploader = m
                        .pointer("/owner/username")
                        .or_else(|| m.pointer("/user/username"))
                        .and_then(Value::as_str)
                        .map(ToString::to_string);
                    let thumbnail_url = m
                        .get("display_url")
                        .or_else(|| m.pointer("/image_versions2/candidates/0/url"))
                        .and_then(Value::as_str)
                        .map(ToString::to_string);
                    let duration_seconds = m
                        .get("video_duration")
                        .and_then(Value::as_f64)
                        .map(|d| d.round() as u64);

                    return Ok(MediaInfo {
                        id: shortcode.to_string(),
                        title,
                        uploader,
                        duration_seconds,
                        thumbnail_url,
                        webpage_url: webpage_url.to_string(),
                        platform: Platform::Instagram,
                        formats: vec![FormatOption {
                            format_id: "ig-hd".into(),
                            label: "MP4 (Original)".into(),
                            ext: "mp4".into(),
                            kind: StreamKind::Muxed,
                            url: vurl.to_string(),
                            paired_audio_url: None,
                            paired_audio_codec: None,
                            video_codec: Some("h264".into()),
                            audio_codec: Some("aac".into()),
                            width: m.pointer("/dimensions/width").and_then(Value::as_u64).map(|v| v as u32),
                            height: m.pointer("/dimensions/height").and_then(Value::as_u64).map(|v| v as u32),
                            fps: None,
                            bitrate_kbps: None,
                            filesize_bytes: None,
                            http_headers: headers,
                        }],
                        extractor_source: "native-rust".into(),
                    });
                }
            }
        }

        // Fallback: HTML embed regex extraction
        let raw_video = self
            .video_url_regex
            .captures(body)
            .and_then(|c| c.get(1))
            .map(|m| unescape_json_url(m.as_str()))
            .ok_or_else(|| DlError::ExtractionFailed {
                platform: "instagram".into(),
                message: "No video URL found (post may require sessionid cookie)".into(),
            })?;

        let title = self
            .title_regex
            .captures(body)
            .and_then(|c| c.get(1))
            .map(|m| m.as_str().to_string())
            .unwrap_or_else(|| format!("Instagram {shortcode}"));
        let thumbnail_url = self
            .thumb_regex
            .captures(body)
            .and_then(|c| c.get(1))
            .map(|m| unescape_json_url(m.as_str()));

        Ok(MediaInfo {
            id: shortcode.to_string(),
            title,
            uploader: None,
            duration_seconds: None,
            thumbnail_url,
            webpage_url: webpage_url.to_string(),
            platform: Platform::Instagram,
            formats: vec![FormatOption {
                format_id: "ig-embed".into(),
                label: "MP4 (Embed)".into(),
                ext: "mp4".into(),
                kind: StreamKind::Muxed,
                url: raw_video,
                paired_audio_url: None,
                paired_audio_codec: None,
                video_codec: Some("h264".into()),
                audio_codec: Some("aac".into()),
                width: None,
                height: None,
                fps: None,
                bitrate_kbps: None,
                filesize_bytes: None,
                http_headers: headers,
            }],
            extractor_source: "native-rust".into(),
        })
    }
}

fn unescape_json_url(input: &str) -> String {
    input
        .replace("\\u0026", "&")
        .replace("\\/", "/")
        .replace("&amp;", "&")
}

#[async_trait]
impl Extractor for InstagramExtractor {
    fn platform(&self) -> Platform {
        Platform::Instagram
    }

    fn can_handle(&self, url: &str) -> bool {
        self.shortcode(url).is_some()
    }

    async fn extract(
        &self,
        client: &Client,
        url: &str,
        options: &ExtractOptions,
    ) -> DlResult<MediaInfo> {
        let shortcode = self
            .shortcode(url)
            .ok_or_else(|| DlError::InvalidUrl(url.into()))?;
        let ua = options.user_agent.as_deref().unwrap_or(IG_UA);

        // Try public embed endpoint first (works for public reels/posts without login).
        let embed_url = format!("https://www.instagram.com/p/{shortcode}/embed/captioned/");
        let mut req = client.get(&embed_url).header("User-Agent", ua);
        if let Some(cookie) = &options.cookies {
            req = req.header("Cookie", cookie);
        }

        let resp = req.send().await?;
        let body = resp.text().await?;
        self.parse_embed_or_graphql(&shortcode, url, &body, ua, options.cookies.as_deref())
    }
}
