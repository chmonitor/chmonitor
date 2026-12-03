//! `chm agent` — one-shot AI agent request.

use std::io::{self, Read};

use anyhow::{bail, Context, Result};
use futures_util::StreamExt;
use reqwest::Client;
use serde_json::Value;

use crate::{client::apply_auth, config::AppConfig, credentials, output, sse::SseDecoder};

pub async fn run(
    client: &Client,
    cfg: &AppConfig,
    prompt: Option<String>,
    model: Option<String>,
) -> Result<()> {
    let text = match prompt {
        Some(p) if !p.trim().is_empty() => p,
        _ => {
            let mut buf = String::new();
            io::stdin()
                .read_to_string(&mut buf)
                .context("failed to read prompt from stdin")?;
            if buf.trim().is_empty() {
                bail!("no prompt given — pass an argument or pipe text on stdin");
            }
            buf
        }
    };

    let url = format!("{}/api/v1/agent", cfg.base_url.trim_end_matches('/'));
    let mut body = serde_json::json!({
        "message": text.trim(),
        "hostId": cfg.host_id,
    });
    if let Some(m) = model {
        body["model"] = Value::String(m);
    }

    let token = credentials::resolve_token(cfg)?;
    let api_key = credentials::resolve_api_key(cfg)?;

    let resp = apply_auth(client.post(&url), token.as_deref(), api_key.as_deref())
        .header("Accept", "text/event-stream")
        .json(&body)
        .send()
        .await
        .with_context(|| format!("failed to reach agent at {url}"))?;

    let status = resp.status();
    if !status.is_success() {
        let text = resp.text().await.unwrap_or_default();
        bail!(
            "agent returned HTTP {status}: {}",
            crate::client::truncate_body(text.trim(), 300).unwrap_or_default()
        );
    }

    let content_type = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_string();

    if content_type.contains("text/event-stream") || content_type.contains("text/plain") {
        let mut stream = resp.bytes_stream();
        let mut decoder = SseDecoder::default();
        let mut buffer = String::new();
        let mut emit = |pieces: Vec<String>| {
            for piece in pieces {
                print!("{piece}");
                let _ = io::Write::flush(&mut io::stdout());
                buffer.push_str(&piece);
            }
        };
        while let Some(chunk) = stream.next().await {
            let chunk = chunk.context("error reading agent stream")?;
            emit(decoder.push(&chunk)?);
        }
        emit(decoder.finish()?);
        if !buffer.ends_with('\n') {
            println!();
        }
        if cfg.json {
            output::print_json(&serde_json::json!({ "text": buffer }))?;
        }
    } else {
        let text = resp.text().await.unwrap_or_default();
        if cfg.json {
            if let Ok(v) = serde_json::from_str::<Value>(&text) {
                output::print_json(&v)?;
            } else {
                output::print_json(&serde_json::json!({ "text": text }))?;
            }
        } else {
            println!("{text}");
        }
    }
    Ok(())
}
