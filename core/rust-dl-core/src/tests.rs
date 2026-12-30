use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use ed25519_dalek::{Signer, SigningKey};
use rand::rngs::OsRng;
use serde_json::json;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;
use tokio_util::sync::CancellationToken;

use crate::downloader::{download_hls_stream, download_http_file, ProgressEmitter};
use crate::extractors::direct::DirectHlsExtractor;
use crate::extractors::facebook::FacebookExtractor;
use crate::extractors::instagram::InstagramExtractor;
use crate::extractors::tiktok::TikTokExtractor;
use crate::extractors::twitter::TwitterExtractor;
use crate::extractors::youtube::YouTubeExtractor;
use crate::extractors::{Extractor, HybridExtractorRegistry};
use crate::media_pipeline::{
    is_fast_rust_remux_eligible, parse_ffmpeg_progress_line, parse_ffprobe_json,
    remux_mp4_pure_rust,
};
use crate::ota::{
    sha256_hex, verify_manifest_signature, verify_script_sha256, OtaManifest, OtaScriptEntry,
    OtaUpdater, QuickJsSandbox,
};
use crate::types::{
    DownloadProgress, ExtractOptions, OutputContainer, Platform, PostProcessOptions,
    ProgressListener, StreamKind,
};

struct MockListener {
    events: Mutex<Vec<DownloadProgress>>,
}

impl MockListener {
    fn new() -> Self {
        Self {
            events: Mutex::new(Vec::new()),
        }
    }
}

impl ProgressListener for MockListener {
    fn on_progress(&self, progress: DownloadProgress) {
        self.events.lock().unwrap().push(progress);
    }
}

#[test]
fn test_youtube_extractor_fixture() {
    let yt = YouTubeExtractor::new();
    assert!(yt.can_handle("https://www.youtube.com/watch?v=dQw4w9WgXcQ"));
    assert!(yt.can_handle("https://youtu.be/dQw4w9WgXcQ"));
    assert!(yt.can_handle("https://youtube.com/shorts/dQw4w9WgXcQ"));

    let fixture = json!({
        "playabilityStatus": { "status": "OK" },
        "videoDetails": {
            "title": "Sample 4K Video",
            "author": "Hameli Channel",
            "lengthSeconds": "212",
            "thumbnail": { "thumbnails": [{ "url": "https://img.example/hq.jpg" }] }
        },
        "streamingData": {
            "formats": [{
                "itag": 18,
                "url": "https://cdn.example/360.mp4",
                "mimeType": "video/mp4; codecs=\"avc1.42001E, mp4a.40.2\"",
                "width": 640,
                "height": 360,
                "qualityLabel": "360p"
            }],
            "adaptiveFormats": [
                {
                    "itag": 137,
                    "url": "https://cdn.example/1080.mp4",
                    "mimeType": "video/mp4; codecs=\"avc1.640028\"",
                    "width": 1920,
                    "height": 1080,
                    "qualityLabel": "1080p",
                    "bitrate": 4500000
                },
                {
                    "itag": 140,
                    "url": "https://cdn.example/audio.m4a",
                    "mimeType": "audio/mp4; codecs=\"mp4a.40.2\"",
                    "bitrate": 128000
                }
            ]
        }
    });

    let info = yt
        .parse_player_response(
            "dQw4w9WgXcQ",
            "https://youtu.be/dQw4w9WgXcQ",
            &fixture,
            "TestUA",
            None,
        )
        .expect("YouTube fixture should parse");

    assert_eq!(info.platform, Platform::YouTube);
    assert_eq!(info.title, "Sample 4K Video");
    assert_eq!(info.duration_seconds, Some(212));
    let hd = info.formats.iter().find(|f| f.height == Some(1080)).unwrap();
    assert_eq!(hd.kind, StreamKind::VideoOnly);
    assert_eq!(
        hd.paired_audio_url.as_deref(),
        Some("https://cdn.example/audio.m4a")
    );
}

#[test]
fn test_tiktok_extractor_fixture_and_headers() {
    let tt = TikTokExtractor::new();
    assert!(tt.can_handle("https://vm.tiktok.com/ZM123456/"));
    let html = r#"<html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">
    {"__DEFAULT_SCOPE__":{"webapp.video-detail":{"itemInfo":{"itemStruct":{
      "id":"734567890",
      "desc":"Cool TikTok Clip",
      "author":{"nickname":"CreatorX"},
      "video":{"duration":15,"cover":"https://img.tt/c.jpg","playAddr":"https://v.tt/play.mp4","width":1080,"height":1920}
    }}}}}
    </script></html>"#;

    let info = tt
        .parse_rehydration_html(
            html,
            "https://www.tiktok.com/@creatorx/video/734567890",
            Some("tt_chain_token=abc".into()),
            "Mozilla/5.0",
        )
        .expect("TikTok fixture should parse");

    assert_eq!(info.platform, Platform::TikTok);
    assert_eq!(info.title, "Cool TikTok Clip");
    let fmt = &info.formats[0];
    assert_eq!(fmt.http_headers.get("Cookie").map(String::as_str), Some("tt_chain_token=abc"));
    assert_eq!(fmt.http_headers.get("Referer").map(String::as_str), Some("https://www.tiktok.com/"));
}

#[test]
fn test_instagram_facebook_twitter_hls_fixtures() {
    // Instagram
    let ig = InstagramExtractor::new();
    let ig_json = r#"{"data":{"xdt_shortcode_media":{"video_url":"https://ig.cdn/reel.mp4","display_url":"https://ig.cdn/t.jpg","video_duration":18.4,"owner":{"username":"ig_user"},"edge_media_to_caption":{"edges":[{"node":{"text":"My Reel"}}]}}}}"#;
    let ig_info = ig
        .parse_embed_or_graphql("ABC123", "https://www.instagram.com/reel/ABC123/", ig_json, "UA", Some("sessionid=xyz"))
        .unwrap();
    assert_eq!(ig_info.platform, Platform::Instagram);
    assert_eq!(ig_info.formats[0].http_headers.get("Cookie").map(String::as_str), Some("sessionid=xyz"));

    // Facebook
    let fb = FacebookExtractor::new();
    let fb_html = r#"<meta property="og:title" content="FB Clip"><script>"browser_native_hd_url":"https:\/\/fb.cdn\/hd.mp4","browser_native_sd_url":"https:\/\/fb.cdn\/sd.mp4"</script>"#;
    let fb_info = fb.parse_html(fb_html, "https://fb.watch/xyz/", "UA", None).unwrap();
    assert_eq!(fb_info.platform, Platform::Facebook);
    assert_eq!(fb_info.formats.len(), 2);
    assert_eq!(fb_info.formats[0].url, "https://fb.cdn/hd.mp4");

    // X / Twitter
    let tw = TwitterExtractor::new();
    let tw_json = json!({
        "text": "Sample Tweet Video",
        "user": { "screen_name": "rustlang" },
        "video": {
            "durationMs": 12000,
            "variants": [
                { "type": "video/mp4", "src": "https://video.twimg.com/ext_tw_video/1/pu/vid/640x360/low.mp4", "bitrate": 832000 },
                { "type": "video/mp4", "src": "https://video.twimg.com/ext_tw_video/1/pu/vid/1280x720/hd.mp4", "bitrate": 2176000 }
            ]
        }
    });
    let tw_info = tw
        .parse_syndication_json("123456", "https://x.com/rustlang/status/123456", &tw_json, "UA")
        .unwrap();
    assert_eq!(tw_info.platform, Platform::TwitterX);
    assert_eq!(tw_info.formats[0].bitrate_kbps, Some(2176));

    // HLS Master Playlist
    let hls = DirectHlsExtractor::new();
    let m3u8 = b"#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2800000,RESOLUTION=1280x720\n720p/index.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360\n360p/index.m3u8\n";
    let hls_info = hls
        .parse_hls_master("https://cdn.example/live/master.m3u8", m3u8)
        .unwrap();
    assert_eq!(hls_info.platform, Platform::Hls);
    assert_eq!(hls_info.formats.len(), 2);
    assert_eq!(hls_info.formats[0].height, Some(720));
}

#[test]
fn test_ota_ed25519_and_sha256_verification() {
    let mut csprng = OsRng;
    let signing_key = SigningKey::generate(&mut csprng);
    let pubkey_hex = hex::encode(signing_key.verifying_key().to_bytes());

    let script_bytes = b"function extract(url) { return '{}'; }";
    let script_hash = sha256_hex(script_bytes);

    let mut manifest = OtaManifest {
        version: "2026.12.30".into(),
        published_at: "2026-12-30T00:00:00Z".into(),
        scripts: vec![OtaScriptEntry {
            platform: "youtube".into(),
            version: "1.0.1".into(),
            url: "https://example.com/youtube.js".into(),
            sha256: script_hash.clone(),
        }],
        signature: String::new(),
    };

    let sig = signing_key.sign(&manifest.canonical_payload());
    manifest.signature = hex::encode(sig.to_bytes());

    // Valid signature + valid SHA-256 must pass
    assert!(verify_manifest_signature(&manifest, &pubkey_hex).is_ok());
    assert!(verify_script_sha256(script_bytes, &script_hash).is_ok());

    // Tampered manifest must fail Ed25519 check
    let mut tampered = manifest.clone();
    tampered.version = "9.9.9".into();
    assert!(verify_manifest_signature(&tampered, &pubkey_hex).is_err());

    // Tampered script bytes must fail SHA-256 check
    assert!(verify_script_sha256(b"alert('evil')", &script_hash).is_err());
}

#[tokio::test]
async fn test_quickjs_sandbox_and_fallback() {
    // Test sync decipher in QuickJS
    let out = QuickJsSandbox::eval_decipher_sync(
        "function decipher(s) { return s.split('').reverse().join(''); }",
        "abc123",
    )
    .unwrap();
    assert_eq!(out, "321cba");

    // Verify sandbox cannot access filesystem/process globals
    let tmp = tempfile::tempdir().unwrap();
    let mut csprng = OsRng;
    let signing_key = SigningKey::generate(&mut csprng);
    let pubkey_hex = hex::encode(signing_key.verifying_key().to_bytes());

    let ota_script = r#"
    function extract(url, optsJson) {
        if (typeof require !== 'undefined') { throw new Error('sandbox escaped'); }
        return JSON.stringify({
            id: "ota-1",
            title: "From OTA QuickJS",
            uploader: "OTA",
            duration_seconds: 42,
            thumbnail_url: null,
            webpage_url: url,
            platform: "Direct",
            formats: [{
                format_id: "ota-mp4",
                label: "OTA MP4",
                ext: "mp4",
                kind: "Muxed",
                url: url,
                paired_audio_url: null,
                paired_audio_codec: null,
                video_codec: "h264",
                audio_codec: "aac",
                width: 1280,
                height: 720,
                fps: 30,
                bitrate_kbps: 1500,
                filesize_bytes: null,
                http_headers: {}
            }],
            extractor_source: "ota-js"
        });
    }
    "#;

    let ota_dir = tmp.path().join("ota_extractors");
    std::fs::create_dir_all(&ota_dir).unwrap();
    std::fs::write(ota_dir.join("direct.js"), ota_script.as_bytes()).unwrap();

    let mut manifest = OtaManifest {
        version: "1.2.3".into(),
        published_at: "2026-12-30T00:00:00Z".into(),
        scripts: vec![OtaScriptEntry {
            platform: "direct".into(),
            version: "1.2.3".into(),
            url: "https://example.com/direct.js".into(),
            sha256: sha256_hex(ota_script.as_bytes()),
        }],
        signature: String::new(),
    };
    manifest.signature = hex::encode(signing_key.sign(&manifest.canonical_payload()).to_bytes());
    std::fs::write(
        ota_dir.join("manifest.json"),
        serde_json::to_string(&manifest).unwrap(),
    )
    .unwrap();

    let updater = Arc::new(OtaUpdater::new(tmp.path(), None, Some(pubkey_hex)));
    let registry = HybridExtractorRegistry::new(Some(updater));
    let client = reqwest::Client::new();

    let info = registry
        .extract(&client, "https://cdn.example/video.mp4", &ExtractOptions::default())
        .await
        .unwrap();
    assert_eq!(info.title, "From OTA QuickJS");
    assert_eq!(info.extractor_source, "ota-js:1.2.3");
}

#[tokio::test]
async fn test_chunked_range_download_headers_and_cancel() {
    let payload = Arc::new(vec![b'A'; 320 * 1024]); // 320 KB (> 256 KB threshold)
    let seen_custom_header = Arc::new(Mutex::new(false));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();

    let server_payload = Arc::clone(&payload);
    let server_header_flag = Arc::clone(&seen_custom_header);
    tokio::spawn(async move {
        while let Ok((mut socket, _)) = listener.accept().await {
            let data = Arc::clone(&server_payload);
            let flag = Arc::clone(&server_header_flag);
            tokio::spawn(async move {
                let mut buf = [0u8; 2048];
                let n = socket.read(&mut buf).await.unwrap_or(0);
                let req = String::from_utf8_lossy(&buf[..n]);
                if req.to_ascii_lowercase().contains("x-hameli-token: secret123") {
                    *flag.lock().unwrap() = true;
                }
                if req.starts_with("HEAD ") {
                    let resp = format!(
                        "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nAccept-Ranges: bytes\r\n\r\n",
                        data.len()
                    );
                    let _ = socket.write_all(resp.as_bytes()).await;
                } else if let Some(range_line) = req.lines().find(|l| l.to_ascii_lowercase().starts_with("range: bytes=")) {
                    let spec = range_line.split('=').nth(1).unwrap().trim();
                    let parts: Vec<&str> = spec.split('-').collect();
                    let start: usize = parts[0].parse().unwrap_or(0);
                    let end: usize = parts.get(1).and_then(|s| s.parse().ok()).unwrap_or(data.len() - 1);
                    let slice = &data[start..=end];
                    let resp = format!(
                        "HTTP/1.1 206 Partial Content\r\nContent-Length: {}\r\nContent-Range: bytes {}-{}/{}\r\n\r\n",
                        slice.len(),
                        start,
                        end,
                        data.len()
                    );
                    let _ = socket.write_all(resp.as_bytes()).await;
                    let _ = socket.write_all(slice).await;
                } else {
                    let resp = format!("HTTP/1.1 200 OK\r\nContent-Length: {}\r\n\r\n", data.len());
                    let _ = socket.write_all(resp.as_bytes()).await;
                    let _ = socket.write_all(&data).await;
                }
            });
        }
    });

    let tmp = tempfile::tempdir().unwrap();
    let dest = tmp.path().join("chunked.bin");
    let client = reqwest::Client::new();
    let mut headers = HashMap::new();
    headers.insert("X-Hameli-Token".into(), "secret123".into());
    let mock_listener = Arc::new(MockListener::new());
    let emitter = ProgressEmitter::new("t1".into(), mock_listener.clone());
    let cancel = CancellationToken::new();

    download_http_file(
        &client,
        &format!("http://{addr}/file.mp4"),
        &dest,
        &headers,
        4,
        &cancel,
        &emitter,
    )
    .await
    .unwrap();

    assert_eq!(std::fs::read(&dest).unwrap().len(), payload.len());
    assert!(*seen_custom_header.lock().unwrap());

    // Cancellation test
    let pre_cancelled = CancellationToken::new();
    pre_cancelled.cancel();
    let res = download_http_file(
        &client,
        &format!("http://{addr}/file.mp4"),
        &tmp.path().join("cancelled.bin"),
        &headers,
        4,
        &pre_cancelled,
        &emitter,
    )
    .await;
    assert!(matches!(res, Err(crate::types::DlError::Cancelled)));
}

#[test]
fn test_hybrid_pipeline_helpers_and_ffprobe_parsing() {
    let fast_opts = PostProcessOptions {
        container: OutputContainer::Mp4,
        audio_bitrate_kbps: None,
        embed_metadata: false,
        embed_thumbnail: false,
        subtitle_path: None,
        force_ffmpeg: false,
    };
    assert!(is_fast_rust_remux_eligible(Some("avc1.640028"), Some("mp4a.40.2"), &fast_opts, false));
    assert!(!is_fast_rust_remux_eligible(Some("vp9"), Some("opus"), &fast_opts, false));

    // Single-file pure-Rust fast remux copy test
    let tmp = tempfile::tempdir().unwrap();
    let src = tmp.path().join("in.mp4");
    let dst = tmp.path().join("out.mp4");
    std::fs::write(&src, b"ftypmp42mockdata").unwrap();
    remux_mp4_pure_rust(&src, None, &dst).unwrap();
    assert_eq!(std::fs::read(&dst).unwrap(), b"ftypmp42mockdata");

    // FFmpeg progress line parser
    assert_eq!(parse_ffmpeg_progress_line("out_time_us=12500000"), Some(12.5));
    assert_eq!(parse_ffmpeg_progress_line("bitrate=128kbits/s"), None);

    // FFprobe JSON parser
    let ffprobe_sample = r#"{
        "format": { "format_name": "mov,mp4,m4a", "duration": "125.5", "size": "10485760", "bit_rate": "668400" },
        "streams": [
            { "index": 0, "codec_type": "video", "codec_name": "h264", "width": 1920, "height": 1080, "bit_rate": "540000" },
            { "index": 1, "codec_type": "audio", "codec_name": "aac", "sample_rate": "48000", "channels": 2, "bit_rate": "128000" }
        ]
    }"#;
    let probe = parse_ffprobe_json("/tmp/sample.mp4", ffprobe_sample).unwrap();
    assert_eq!(probe.video_codec.as_deref(), Some("h264"));
    assert_eq!(probe.audio_codec.as_deref(), Some("aac"));
    assert_eq!(probe.width, Some(1920));
    assert_eq!(probe.height, Some(1080));
    assert_eq!(probe.stream_count, 2);
}

#[tokio::test]
async fn test_hls_segment_downloader() {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();

    tokio::spawn(async move {
        while let Ok((mut socket, _)) = listener.accept().await {
            tokio::spawn(async move {
                let mut buf = [0u8; 1024];
                let n = socket.read(&mut buf).await.unwrap_or(0);
                let req = String::from_utf8_lossy(&buf[..n]);
                let body: &[u8] = if req.contains("playlist.m3u8") {
                    b"#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXTINF:4.0,\nseg0.ts\n#EXTINF:4.0,\nseg1.ts\n#EXT-X-ENDLIST\n"
                } else if req.contains("seg0.ts") {
                    b"SEG0_DATA_"
                } else {
                    b"SEG1_DATA"
                };
                let resp = format!("HTTP/1.1 200 OK\r\nContent-Length: {}\r\n\r\n", body.len());
                let _ = socket.write_all(resp.as_bytes()).await;
                let _ = socket.write_all(body).await;
            });
        }
    });

    let tmp = tempfile::tempdir().unwrap();
    let out_ts = tmp.path().join("merged.ts");
    let client = reqwest::Client::new();
    let mock_listener = Arc::new(MockListener::new());
    let emitter = ProgressEmitter::new("hls-1".into(), mock_listener.clone());

    download_hls_stream(
        &client,
        &format!("http://{addr}/playlist.m3u8"),
        &out_ts,
        &HashMap::new(),
        2,
        &CancellationToken::new(),
        &emitter,
    )
    .await
    .unwrap();

    assert_eq!(std::fs::read(&out_ts).unwrap(), b"SEG0_DATA_SEG1_DATA");
}
