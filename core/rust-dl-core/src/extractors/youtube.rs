use std::collections::HashMap;
use async_trait::async_trait;
use regex::Regex;
use reqwest::Client;
use serde_json::{json, Value};

use crate::extractors::Extractor;
use crate::ota::QuickJsSandbox;
use crate::types::{
    DlError, DlResult, ExtractOptions, FormatOption, MediaInfo, Platform, StreamKind,
};

const INNERTUBE_PLAYER_ENDPOINT: &str = "https://www.youtube.com/youtubei/v1/player?prettyPrint=false";

#[derive(Clone, Copy)]
struct InnerTubeClientProfile {
    name: &'static str,
    version: &'static str,
    user_agent: &'static str,
    android_sdk: Option<u32>,
    os_name: &'static str,
}

const CLIENT_CHAIN: &[InnerTubeClientProfile] = &[
    InnerTubeClientProfile {
        name: "ANDROID",
        version: "19.29.37",
        user_agent: "com.google.android.youtube/19.29.37 (Linux; U; Android 14) gzip",
        android_sdk: Some(34),
        os_name: "Android",
    },
    InnerTubeClientProfile {
        name: "IOS",
        version: "19.29.1",
        user_agent: "com.google.ios.youtube/19.29.1 (iPhone16,2; U; CPU iOS 17_5_1 like Mac OS X;)",
        android_sdk: None,
        os_name: "iOS",
    },
    InnerTubeClientProfile {
        name: "TVHTML5_SIMPLY_EMBEDDED_PLAYER",
        version: "2.0",
        user_agent: "Mozilla/5.0 (ChromiumStylePlatform) Cobalt/Version",
        android_sdk: None,
        os_name: "Linux",
    },
];

pub struct YouTubeExtractor {
    id_regex: Regex,
}

impl YouTubeExtractor {
    pub fn new() -> Self {
        let id_regex = Regex::new(
            r"(?:youtube\.com/(?:watch\?.*v=|shorts/|embed/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})",
        )
        .expect("valid YouTube regex");
        Self { id_regex }
    }

    pub fn extract_video_id(&self, url: &str) -> Option<String> {
        self.id_regex
            .captures(url)
            .and_then(|c| c.get(1))
            .map(|m| m.as_str().to_string())
    }

    /// Parses an InnerTube `/youtubei/v1/player` JSON response into `MediaInfo`.
    /// Exposed as `pub` so unit tests can verify parsing against mock fixtures.
    pub fn parse_player_response(
        &self,
        video_id: &str,
        webpage_url: &str,
        json_val: &Value,
        client_ua: &str,
        js_decipher_script: Option<&str>,
    ) -> DlResult<MediaInfo> {
        let status = json_val
            .pointer("/playabilityStatus/status")
            .and_then(Value::as_str)
            .unwrap_or("UNKNOWN");
        if status != "OK" {
            let reason = json_val
                .pointer("/playabilityStatus/reason")
                .and_then(Value::as_str)
                .unwrap_or("Unplayable video");
            return Err(DlError::ExtractionFailed {
                platform: "youtube".into(),
                message: format!("{status}: {reason}"),
            });
        }

        let details = json_val.get("videoDetails").unwrap_or(&Value::Null);
        let title = details
            .get("title")
            .and_then(Value::as_str)
            .unwrap_or("YouTube Video")
            .to_string();
        let uploader = details
            .get("author")
            .and_then(Value::as_str)
            .map(ToString::to_string);
        let duration_seconds = details
            .get("lengthSeconds")
            .and_then(Value::as_str)
            .and_then(|s| s.parse::<u64>().ok());
        let thumbnail_url = details
            .pointer("/thumbnail/thumbnails")
            .and_then(Value::as_array)
            .and_then(|arr| arr.last())
            .and_then(|t| t.get("url"))
            .and_then(Value::as_str)
            .map(ToString::to_string);

        let streaming = json_val.get("streamingData").unwrap_or(&Value::Null);
        let mut base_headers = HashMap::new();
        base_headers.insert("User-Agent".into(), client_ua.to_string());
        base_headers.insert("Referer".into(), "https://www.youtube.com/".into());

        let mut formats = Vec::new();
        let mut best_audio_m4a: Option<(String, String, u64)> = None;
        let mut best_audio_any: Option<(String, String, u64)> = None;

        // First scan adaptiveFormats to find best audio streams for pairing with 1080p/1440p/4K video.
        if let Some(adaptive) = streaming.get("adaptiveFormats").and_then(Value::as_array) {
            for item in adaptive {
                let mime = item.get("mimeType").and_then(Value::as_str).unwrap_or("");
                if !mime.starts_with("audio/") {
                    continue;
                }
                let Some(url) = resolve_stream_url(item, js_decipher_script) else {
                    continue;
                };
                let bitrate = item.get("bitrate").and_then(Value::as_u64).unwrap_or(0) / 1000;
                let codec = extract_codecs(mime).unwrap_or_else(|| "aac".into());
                let is_m4a = mime.contains("audio/mp4");

                if is_m4a && best_audio_m4a.as_ref().map_or(true, |b| bitrate > b.2) {
                    best_audio_m4a = Some((url.clone(), codec.clone(), bitrate));
                }
                if best_audio_any.as_ref().map_or(true, |b| bitrate > b.2) {
                    best_audio_any = Some((url.clone(), codec.clone(), bitrate));
                }

                let ext = if is_m4a { "m4a" } else { "webm" };
                formats.push(FormatOption {
                    format_id: format!("yt-aud-{}", item.get("itag").and_then(Value::as_u64).unwrap_or(0)),
                    label: format!("Audio {} ({}kbps)", ext.to_uppercase(), bitrate.max(128)),
                    ext: ext.into(),
                    kind: StreamKind::AudioOnly,
                    url,
                    paired_audio_url: None,
                    paired_audio_codec: None,
                    video_codec: None,
                    audio_codec: Some(codec),
                    width: None,
                    height: None,
                    fps: None,
                    bitrate_kbps: Some(bitrate),
                    filesize_bytes: parse_content_length(item),
                    http_headers: base_headers.clone(),
                });
            }
        }

        // Muxed formats (video + audio in one stream).
        if let Some(muxed) = streaming.get("formats").and_then(Value::as_array) {
            for item in muxed {
                let Some(url) = resolve_stream_url(item, js_decipher_script) else {
                    continue;
                };
                let mime = item.get("mimeType").and_then(Value::as_str).unwrap_or("video/mp4");
                let height = item.get("height").and_then(Value::as_u64).map(|v| v as u32);
                let width = item.get("width").and_then(Value::as_u64).map(|v| v as u32);
                let fps = item.get("fps").and_then(Value::as_u64).map(|v| v as u32);
                let quality_label = item
                    .get("qualityLabel")
                    .and_then(Value::as_str)
                    .map(ToString::to_string)
                    .unwrap_or_else(|| format!("{}p", height.unwrap_or(360)));
                formats.push(FormatOption {
                    format_id: format!("yt-mux-{}", item.get("itag").and_then(Value::as_u64).unwrap_or(0)),
                    label: format!("{quality_label} MP4 (Muxed)"),
                    ext: "mp4".into(),
                    kind: StreamKind::Muxed,
                    url,
                    paired_audio_url: None,
                    paired_audio_codec: None,
                    video_codec: extract_codecs(mime),
                    audio_codec: Some("mp4a.40.2".into()),
                    width,
                    height,
                    fps,
                    bitrate_kbps: item.get("bitrate").and_then(Value::as_u64).map(|b| b / 1000),
                    filesize_bytes: parse_content_length(item),
                    http_headers: base_headers.clone(),
                });
            }
        }

        // Adaptive video formats (1080p/1440p/4K) paired with best audio.
        let paired = best_audio_m4a.or(best_audio_any);
        if let Some(adaptive) = streaming.get("adaptiveFormats").and_then(Value::as_array) {
            for item in adaptive {
                let mime = item.get("mimeType").and_then(Value::as_str).unwrap_or("");
                if !mime.starts_with("video/") {
                    continue;
                }
                let Some(url) = resolve_stream_url(item, js_decipher_script) else {
                    continue;
                };
                let height = item.get("height").and_then(Value::as_u64).map(|v| v as u32);
                let width = item.get("width").and_then(Value::as_u64).map(|v| v as u32);
                let fps = item.get("fps").and_then(Value::as_u64).map(|v| v as u32);
                let quality_label = item
                    .get("qualityLabel")
                    .and_then(Value::as_str)
                    .map(ToString::to_string)
                    .unwrap_or_else(|| format!("{}p", height.unwrap_or(720)));
                let ext = if mime.contains("video/mp4") { "mp4" } else { "webm" };
                let vcodec = extract_codecs(mime);

                formats.push(FormatOption {
                    format_id: format!("yt-vid-{}", item.get("itag").and_then(Value::as_u64).unwrap_or(0)),
                    label: format!("{quality_label} {} (HD+Audio)", ext.to_uppercase()),
                    ext: ext.into(),
                    kind: StreamKind::VideoOnly,
                    url,
                    paired_audio_url: paired.as_ref().map(|p| p.0.clone()),
                    paired_audio_codec: paired.as_ref().map(|p| p.1.clone()),
                    video_codec: vcodec,
                    audio_codec: paired.as_ref().map(|p| p.1.clone()),
                    width,
                    height,
                    fps,
                    bitrate_kbps: item.get("bitrate").and_then(Value::as_u64).map(|b| b / 1000),
                    filesize_bytes: parse_content_length(item),
                    http_headers: base_headers.clone(),
                });
            }
        }

        // HLS manifest fallback if present
        if let Some(hls) = streaming.get("hlsManifestUrl").and_then(Value::as_str) {
            formats.push(FormatOption {
                format_id: "yt-hls".into(),
                label: "HLS Adaptive Stream".into(),
                ext: "mp4".into(),
                kind: StreamKind::Hls,
                url: hls.to_string(),
                paired_audio_url: None,
                paired_audio_codec: None,
                video_codec: None,
                audio_codec: None,
                width: None,
                height: None,
                fps: None,
                bitrate_kbps: None,
                filesize_bytes: None,
                http_headers: base_headers,
            });
        }

        // Sort highest resolution first, then audio
        formats.sort_by(|a, b| b.height.unwrap_or(0).cmp(&a.height.unwrap_or(0)));

        if formats.is_empty() {
            return Err(DlError::ExtractionFailed {
                platform: "youtube".into(),
                message: "No playable formats found in InnerTube response".into(),
            });
        }

        Ok(MediaInfo {
            id: video_id.to_string(),
            title,
            uploader,
            duration_seconds,
            thumbnail_url,
            webpage_url: webpage_url.to_string(),
            platform: Platform::YouTube,
            formats,
            extractor_source: "native-rust".into(),
        })
    }
}

fn parse_content_length(item: &Value) -> Option<u64> {
    item.get("contentLength")
        .and_then(Value::as_str)
        .and_then(|s| s.parse::<u64>().ok())
}

fn extract_codecs(mime: &str) -> Option<String> {
    let idx = mime.find("codecs=")?;
    let rest = &mime[idx + 7..];
    let trimmed = rest.trim_matches('"').split(';').next()?.trim_matches('"');
    Some(trimmed.to_string())
}

fn resolve_stream_url(item: &Value, js_decipher_script: Option<&str>) -> Option<String> {
    if let Some(direct_url) = item.get("url").and_then(Value::as_str) {
        if let Some(script) = js_decipher_script {
            if let Ok(transformed) = QuickJsSandbox::eval_decipher_sync(script, direct_url) {
                return Some(transformed);
            }
        }
        return Some(direct_url.to_string());
    }

    // Handle signatureCipher when present using QuickJS sandbox decipher function.
    let cipher = item.get("signatureCipher").and_then(Value::as_str)?;
    let params: HashMap<String, String> = url::form_urlencoded::parse(cipher.as_bytes())
        .into_owned()
        .collect();
    let base_url = params.get("url")?.clone();
    let sig = params.get("s")?;
    let sp = params.get("sp").map(String::as_str).unwrap_or("signature");

    let deciphered_sig = if let Some(script) = js_decipher_script {
        QuickJsSandbox::eval_decipher_sync(script, sig).unwrap_or_else(|_| sig.clone())
    } else {
        sig.clone()
    };

    Some(format!("{base_url}&{sp}={deciphered_sig}"))
}

#[async_trait]
impl Extractor for YouTubeExtractor {
    fn platform(&self) -> Platform {
        Platform::YouTube
    }

    fn can_handle(&self, url: &str) -> bool {
        self.extract_video_id(url).is_some()
    }

    async fn extract(
        &self,
        client: &Client,
        url: &str,
        options: &ExtractOptions,
    ) -> DlResult<MediaInfo> {
        let video_id = self
            .extract_video_id(url)
            .ok_or_else(|| DlError::InvalidUrl(url.into()))?;

        let mut last_err = DlError::ExtractionFailed {
            platform: "youtube".into(),
            message: "All InnerTube clients failed".into(),
        };

        for profile in CLIENT_CHAIN {
            let mut client_obj = json!({
                "clientName": profile.name,
                "clientVersion": profile.version,
                "osName": profile.os_name,
                "hl": "en",
                "gl": "US"
            });
            if let Some(sdk) = profile.android_sdk {
                client_obj["androidSdkVersion"] = json!(sdk);
            }

            let body = json!({
                "videoId": video_id,
                "context": {
                    "client": client_obj
                },
                "contentCheckOk": true,
                "racyCheckOk": true
            });

            let ua = options.user_agent.as_deref().unwrap_or(profile.user_agent);
            let mut req = client
                .post(INNERTUBE_PLAYER_ENDPOINT)
                .header("User-Agent", ua)
                .header("Content-Type", "application/json")
                .header("Origin", "https://www.youtube.com")
                .json(&body);

            if let Some(cookies) = &options.cookies {
                req = req.header("Cookie", cookies);
            }

            match req.send().await {
                Ok(resp) if resp.status().is_success() => {
                    if let Ok(json_val) = resp.json::<Value>().await {
                        match self.parse_player_response(&video_id, url, &json_val, ua, None) {
                            Ok(info) => return Ok(info),
                            Err(err) => last_err = err,
                        }
                    }
                }
                Ok(resp) => {
                    last_err = DlError::HttpStatus {
                        status: resp.status().as_u16(),
                        message: format!("InnerTube {} failed", profile.name),
                    };
                }
                Err(err) => {
                    last_err = DlError::Network(err);
                }
            }
        }

        Err(last_err)
    }
}
