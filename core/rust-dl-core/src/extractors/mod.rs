pub mod direct;
pub mod facebook;
pub mod instagram;
pub mod tiktok;
pub mod twitter;
pub mod youtube;

use std::sync::Arc;
use async_trait::async_trait;
use reqwest::Client;

use crate::ota::{OtaUpdater, QuickJsSandbox};
use crate::types::{DlError, DlResult, ExtractOptions, MediaInfo, Platform};

/// Core trait implemented by every native platform extractor.
#[async_trait]
pub trait Extractor: Send + Sync {
    fn platform(&self) -> Platform;
    fn can_handle(&self, url: &str) -> bool;
    async fn extract(
        &self,
        client: &Client,
        url: &str,
        options: &ExtractOptions,
    ) -> DlResult<MediaInfo>;
}

/// Hybrid registry: checks valid cached OTA QuickJS extractor first, then falls back to built-in Rust extractors.
pub struct HybridExtractorRegistry {
    extractors: Vec<Arc<dyn Extractor>>,
    ota_updater: Option<Arc<OtaUpdater>>,
}

impl HybridExtractorRegistry {
    pub fn new(ota_updater: Option<Arc<OtaUpdater>>) -> Self {
        let extractors: Vec<Arc<dyn Extractor>> = vec![
            Arc::new(youtube::YouTubeExtractor::new()),
            Arc::new(tiktok::TikTokExtractor::new()),
            Arc::new(instagram::InstagramExtractor::new()),
            Arc::new(facebook::FacebookExtractor::new()),
            Arc::new(twitter::TwitterExtractor::new()),
            Arc::new(direct::DirectHlsExtractor::new()),
        ];
        Self {
            extractors,
            ota_updater,
        }
    }

    pub fn detect_platform(&self, url: &str) -> Platform {
        for extractor in &self.extractors {
            if extractor.can_handle(url) {
                return extractor.platform();
            }
        }
        Platform::Unknown
    }

    pub async fn extract(
        &self,
        client: &Client,
        url: &str,
        options: &ExtractOptions,
    ) -> DlResult<MediaInfo> {
        let trimmed = url.trim();
        let parsed = url::Url::parse(trimmed).map_err(|_| DlError::InvalidUrl(trimmed.into()))?;
        if parsed.scheme() != "http" && parsed.scheme() != "https" {
            return Err(DlError::InvalidUrl(trimmed.into()));
        }

        let platform = self.detect_platform(trimmed);

        // 1. Execution priority: try valid cached OTA JS extractor first.
        if let Some(ota) = &self.ota_updater {
            if let Some((version, script_source)) = ota.load_verified_script(platform.as_str()) {
                let sandbox = QuickJsSandbox::new(client.clone());
                match sandbox.execute_extractor(&script_source, trimmed, options, &version).await {
                    Ok(mut info) => {
                        info.extractor_source = format!("ota-js:{version}");
                        return Ok(info);
                    }
                    Err(err) => {
                        tracing::warn!(
                            "OTA JS extractor ({}) failed for {}: {}. Falling back to native Rust.",
                            platform.as_str(),
                            trimmed,
                            err
                        );
                    }
                }
            }
        }

        // 2. Fallback to built-in native Rust extractor.
        for extractor in &self.extractors {
            if extractor.can_handle(trimmed) {
                let mut info = extractor.extract(client, trimmed, options).await?;
                if info.extractor_source.is_empty() {
                    info.extractor_source = "native-rust".to_string();
                }
                return Ok(info);
            }
        }

        Err(DlError::UnsupportedUrl(trimmed.to_string()))
    }
}
