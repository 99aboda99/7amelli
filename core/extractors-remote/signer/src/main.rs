use std::fs;
use std::path::PathBuf;

use clap::{Parser, Subcommand};
use ed25519_dalek::{Signer, SigningKey};
use rand::rngs::OsRng;
use rust_dl_core::ota::{sha256_hex, OtaManifest, OtaScriptEntry};

#[derive(Parser)]
#[command(name = "ota-signer", about = "Ed25519 OTA manifest signing utility for Hameli")]
struct Cli {
    #[command(subcommand)]
    cmd: Cmd,
}

#[derive(Subcommand)]
enum Cmd {
    /// Generate a new Ed25519 keypair (hex)
    Keygen,
    /// Sign a manifest.json for a directory of OTA .js extractor scripts
    Sign {
        #[arg(long)]
        private_key_hex: String,
        #[arg(long)]
        version: String,
        #[arg(long)]
        base_url: String,
        #[arg(long)]
        scripts_dir: PathBuf,
        #[arg(long)]
        output: PathBuf,
    },
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let cli = Cli::parse();
    match cli.cmd {
        Cmd::Keygen => {
            let mut csprng = OsRng;
            let sk = SigningKey::generate(&mut csprng);
            println!("PRIVATE_KEY_HEX={}", hex::encode(sk.to_bytes()));
            println!("PUBLIC_KEY_HEX={}", hex::encode(sk.verifying_key().to_bytes()));
        }
        Cmd::Sign {
            private_key_hex,
            version,
            base_url,
            scripts_dir,
            output,
        } => {
            let sk_bytes: [u8; 32] = hex::decode(private_key_hex.trim())?
                .try_into()
                .map_err(|_| "Private key must be 32 bytes")?;
            let sk = SigningKey::from_bytes(&sk_bytes);

            let mut scripts = Vec::new();
            for entry in fs::read_dir(&scripts_dir)? {
                let entry = entry?;
                let path = entry.path();
                if path.extension().and_then(|e| e.to_str()) == Some("js") {
                    let platform = path
                        .file_stem()
                        .and_then(|s| s.to_str())
                        .unwrap_or("unknown")
                        .to_string();
                    let bytes = fs::read(&path)?;
                    scripts.push(OtaScriptEntry {
                        platform: platform.clone(),
                        version: version.clone(),
                        url: format!("{}/{}.js", base_url.trim_end_matches('/'), platform),
                        sha256: sha256_hex(&bytes),
                    });
                }
            }

            let mut manifest = OtaManifest {
                version,
                published_at: "2026-12-30T00:00:00Z".into(),
                scripts,
                signature: String::new(),
            };
            let sig = sk.sign(&manifest.canonical_payload());
            manifest.signature = hex::encode(sig.to_bytes());
            fs::write(&output, serde_json::to_string_pretty(&manifest)?)?;
            println!("Signed manifest written to {}", output.display());
        }
    }
    Ok(())
}
