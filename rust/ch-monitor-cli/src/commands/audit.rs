//! `chm audit`

use anyhow::{bail, Result};
use reqwest::Client;
use serde_json::{json, Value};

use crate::{
    cli::{AuditArgs, AuditCommand},
    client,
    config::AppConfig,
    output,
};

pub async fn run(client: &Client, cfg: &AppConfig, args: AuditArgs) -> Result<()> {
    match args.command {
        AuditCommand::Export { from, to } => {
            let csv = export_csv(client, cfg, from.as_deref(), to.as_deref()).await?;
            if cfg.json {
                output::print_json(&Value::Array(csv_to_rows(&csv)))?;
            } else {
                print!("{csv}");
                if !csv.ends_with('\n') {
                    println!();
                }
            }
            Ok(())
        }
    }
}

fn export_url(base_url: &str, from: Option<&str>, to: Option<&str>) -> Result<String> {
    let mut url = reqwest::Url::parse(&format!(
        "{}/api/v1/audit/export",
        base_url.trim_end_matches('/')
    ))?;
    for (key, value) in [("from", from), ("to", to)] {
        if let Some(value) = value {
            url.query_pairs_mut().append_pair(key, value);
        }
    }
    Ok(url.into())
}

/// One GET: the endpoint returns `text/csv` and writes an `audit.export` log
/// entry per request, so this must never be retried or repeated.
async fn export_csv(
    client: &Client,
    cfg: &AppConfig,
    from: Option<&str>,
    to: Option<&str>,
) -> Result<String> {
    let url = export_url(&cfg.base_url, from, to)?;
    let (status, text) = client::fetch_status_cfg(client, cfg, url.clone()).await?;
    if !(200..300).contains(&status) {
        bail!(
            "audit export HTTP {status} for {url}.{} {}",
            client::api_error_hint(status),
            client::truncate_body(text.trim(), 200).unwrap_or_default()
        );
    }
    Ok(text)
}

/// Minimal RFC 4180 reader (quoted fields, `""` escapes, CRLF) into one JSON
/// object per data row, keyed by the header row.
fn csv_to_rows(csv: &str) -> Vec<Value> {
    let mut records: Vec<Vec<String>> = Vec::new();
    let mut record: Vec<String> = Vec::new();
    let mut field = String::new();
    let mut in_quotes = false;
    let mut chars = csv.chars().peekable();
    while let Some(c) = chars.next() {
        match (c, in_quotes) {
            ('"', true) if chars.peek() == Some(&'"') => {
                field.push('"');
                chars.next();
            }
            ('"', _) => in_quotes = !in_quotes,
            (',', false) => record.push(std::mem::take(&mut field)),
            ('\r', false) => {}
            ('\n', false) => {
                record.push(std::mem::take(&mut field));
                records.push(std::mem::take(&mut record));
            }
            (c, _) => field.push(c),
        }
    }
    if !field.is_empty() || !record.is_empty() {
        record.push(field);
        records.push(record);
    }
    let mut iter = records.into_iter();
    let Some(header) = iter.next() else {
        return Vec::new();
    };
    iter.map(|row| {
        let mut obj = serde_json::Map::new();
        for (key, value) in header.iter().zip(row) {
            obj.insert(key.clone(), json!(value));
        }
        Value::Object(obj)
    })
    .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cli::Channel;
    use std::{
        io::{Read, Write},
        sync::{
            atomic::{AtomicUsize, Ordering},
            Arc, Mutex,
        },
    };

    const CSV: &str =
        "timestamp,event,metadata\r\n2026-01-01T00:00:00Z,audit.export,\"{\"\"rows\"\":1}\"\r\n";

    fn cfg_for(base_url: String) -> AppConfig {
        AppConfig {
            base_url,
            host_id: 0,
            api_key: None,
            token: None,
            default_chart: "query-count".into(),
            channel: Channel::Stable,
            json: false,
            quiet: false,
            yes: false,
            debug: false,
            credentials_withheld: true,
            user_config_path: std::path::PathBuf::from("/tmp/chm-audit-test.toml"),
        }
    }

    /// Serves `CSV` as text/csv; records every request line.
    fn spawn_csv_stub() -> (String, Arc<AtomicUsize>, Arc<Mutex<Vec<String>>>) {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}", listener.local_addr().unwrap());
        let hits = Arc::new(AtomicUsize::new(0));
        let lines = Arc::new(Mutex::new(Vec::new()));
        let (h, l) = (hits.clone(), lines.clone());
        std::thread::spawn(move || {
            for stream in listener.incoming() {
                let Ok(mut stream) = stream else { continue };
                let mut buf = [0u8; 8192];
                let n = stream.read(&mut buf).unwrap_or(0);
                let request = String::from_utf8_lossy(&buf[..n]).into_owned();
                h.fetch_add(1, Ordering::SeqCst);
                l.lock()
                    .unwrap()
                    .push(request.lines().next().unwrap_or_default().to_string());
                let _ = write!(
                    stream,
                    "HTTP/1.1 200 OK\r\nContent-Type: text/csv; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{CSV}",
                    CSV.len()
                );
            }
        });
        (url, hits, lines)
    }

    #[tokio::test]
    async fn export_makes_one_request_and_returns_csv_with_range() {
        let (url, hits, lines) = spawn_csv_stub();
        let cfg = cfg_for(url);
        let csv = export_csv(&Client::new(), &cfg, Some("2026-01-01"), Some("2026-01-31"))
            .await
            .unwrap();
        assert_eq!(csv, CSV);
        assert_eq!(
            hits.load(Ordering::SeqCst),
            1,
            "export must not be repeated"
        );
        let line = lines.lock().unwrap()[0].clone();
        assert!(line.contains("from=2026-01-01"), "{line}");
        assert!(line.contains("to=2026-01-31"), "{line}");
        assert!(!line.contains("limit"), "{line}");
    }

    #[test]
    fn csv_rows_keep_quoted_commas_and_quotes() {
        let rows = csv_to_rows(CSV);
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0]["event"], "audit.export");
        assert_eq!(rows[0]["metadata"], "{\"rows\":1}");
    }

    #[test]
    fn export_url_omits_unset_bounds() {
        let url = export_url("https://dash.example/", None, None).unwrap();
        assert_eq!(url, "https://dash.example/api/v1/audit/export");
    }
}
