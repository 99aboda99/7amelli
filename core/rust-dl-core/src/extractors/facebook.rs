use std::collections::HashMap;
use async_trait::async_trait;
use regex::Regex;
use reqwest::Client;

use crate::extractors::Extractor;
use crate::types::{
    DlError, DlResult, ExtractOptions, FormatOption, MediaInfo, Platform, StreamKind,
};

const FB_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

pub struct FacebookExtractor {
    url_regex: Regex,
    hd_regex: Regex,
    sd_regex: Regex,
    title_regex: Regex,
    thumb_regex: Regex,
}

impl FacebookExtractor {
    pub fn new() -> Self {
        Self {
            url_regex: Regex::new(
                r"(?i)https?://(?:(?:www\.|m\.|web\.)?facebook\.com/(?:watch|reel|videos|share/v|[^/]+/videos)|fb\.watch/)",
            )
            .unwrap(),
            hd_regex: Regex::new(r#""(?:browser_native_hd_url|playable_url_quality_hd)"\s*:\s*"([^"]+)""#).unwrap(),
            sd_regex: Regex::new(r#""(?:browser_native_sd_url|playable_url)"\s*:\s*"([^"]+)""#).unwrap(),
            title_regex: Regex::new(r#"<meta\s+property="og:title"\s+content="([^"]+)""#).unwrap(),
            thumb_regex: Regex::new(r#"<meta\s+property="og:image"\s+content="([^"]+)""#).unwrap(),
        }
    }

    pub fn parse_html(
        &self,
        html: &str,
        final_url: &str,
        user_agent: &str,
        cookies: Option<&str>,
    ) -> DlResult<MediaInfo> {
        let mut headers = HashMap::new();
        headers.insert("User-Agent".into(), user_agent.to_string());
        headers.insert("Referer".into(), "https://www.facebook.com/".into());
        if let Some(c) = cookies {
            headers.insert("Cookie".into(), c.to_string());
        }

        let mut formats = Vec::new();
        if let Some(hd) = self.hd_regex.captures(html).and_then(|c| c.get(1)) {
            formats.push(FormatOption {
                format_id: "fb-hd".into(),
                label: "HD MP4".into(),
                ext: "mp4".into(),
                kind: StreamKind::Muxed,
                url: unescape_fb_url(hd.as_str()),
                paired_audio_url: None,
                paired_audio_codec: None,
                video_codec: Some("h264".into()),
                audio_codec: Some("aac".into()),
                width: None,
                height: Some(720),
                fps: None,
                bitrate_kbps: None,
                filesize_bytes: None,
                http_headers: headers.clone(),
            });
        }
        if let Some(sd) = self.sd_regex.captures(html).and_then(|c| c.get(1)) {
            formats.push(FormatOption {
                format_id: "fb-sd".into(),
                label: "SD MP4".into(),
                ext: "mp4".into(),
                kind: StreamKind::Muxed,
                url: unescape_fb_url(sd.as_str()),
                paired_audio_url: None,
                paired_audio_codec: None,
                video_codec: Some("h264".into()),
                audio_codec: Some("aac".into()),
                width: None,
                height: Some(480),
                fps: None,
                bitrate_kbps: None,
                filesize_bytes: None,
                http_headers: headers,
            });
        }

        if formats.is_empty() {
            return Err(DlError::ExtractionFailed {
                platform: "facebook".into(),
                message: "No HD/SD stream found in Facebook page (try adding Facebook cookies)".into(),
            });
        }

        let title = self
            .title_regex
            .captures(html)
            .and_then(|c| c.get(1))
            .map(|m| m.as_str().to_string())
            .unwrap_or_else(|| "Facebook Video".into());
        let thumbnail_url = self
            .thumb_regex
            .captures(html)
            .and_then(|c| c.get(1))
            .map(|m| unescape_fb_url(m.as_str()));

        Ok(MediaInfo {
            id: final_url
                .split('/')
                .filter(|s| !s.is_empty())
                .last()
                .unwrap_or("fb-video")
                .to_string(),
            title,
            uploader: None,
            duration_seconds: None,
            thumbnail_url,
            webpage_url: final_url.to_string(),
            platform: Platform::Facebook,
            formats,
            extractor_source: "native-rust".into(),
        })
    }
}

fn unescape_fb_url(raw: &str) -> String {
    raw.replace("\\/", "/")
        .replace("\\u0025", "%")
        .replace("\\u0026", "&")
        .replace("&amp;", "&")
}

#[async_trait]
impl Extractor for FacebookExtractor {
    fn platform(&self) -> Platform {
        Platform::Facebook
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
        let ua = options.user_agent.as_deref().unwrap_or(FB_UA);
        let mut req = client
            .get(url)
            .header("User-Agent", ua)
            .header("Accept", "text/html,application/xhtml+xml");
        if let Some(cookies) = &options.cookies {
            req = req.header("Cookie", cookies);
        }

        let resp = req.send().await?;
        let final_url = resp.url().to_string();
        let html = resp.text().await?;
        self.parse_html(&html, &final_url, ua, options.cookies.as_deref())
    }
}
