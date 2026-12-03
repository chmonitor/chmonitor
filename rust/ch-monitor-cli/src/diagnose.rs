//! Zero-signup local diagnostics: connect directly to a ClickHouse host (no
//! chmonitor account/backend required) and run a fixed set of read-only
//! health checks against `system.query_log`, `system.parts`, and related
//! system tables, then print a scored report.
//!
//! Every query forces `readonly=2` so this can never mutate the target
//! cluster (see `ch_query`). Each check is independent and best-effort: a
//! failing/missing system table (e.g. a minimal or restricted-permission
//! deployment) skips that one check rather than aborting the whole report,
//! mirroring the dashboard's insight collectors
//! (`apps/dashboard/src/lib/insights/collectors.ts`).

use anyhow::{bail, Context, Result};
use comfy_table::{presets::UTF8_FULL, Cell, Color, Table};
use reqwest::Client;
use serde::Serialize;
use serde_json::Value;

/// Direct ClickHouse connection settings for `chm doctor --ch-host`. Distinct from
/// the dashboard-API `AppConfig` used by `hosts`/`chart`/`table`/`tui` — this
/// talks straight to ClickHouse's HTTP interface, no chmonitor backend.
#[derive(Debug, Clone)]
pub struct ChConfig {
    pub url: String,
    pub user: String,
    pub password: String,
    pub database: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Severity {
    Notice,
    Warning,
    Critical,
}

impl Severity {
    fn weight(self) -> u32 {
        match self {
            Severity::Notice => 2,
            Severity::Warning => 8,
            Severity::Critical => 20,
        }
    }

    fn label(self) -> &'static str {
        match self {
            Severity::Notice => "NOTICE",
            Severity::Warning => "WARNING",
            Severity::Critical => "CRITICAL",
        }
    }

    fn color(self) -> Color {
        match self {
            Severity::Notice => Color::Blue,
            Severity::Warning => Color::Yellow,
            Severity::Critical => Color::Red,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct Finding {
    pub id: &'static str,
    pub category: &'static str,
    pub severity: Severity,
    pub title: String,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct SkippedCheck {
    pub check: &'static str,
    pub reason: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct Report {
    pub host: String,
    pub version: String,
    pub uptime_seconds: u64,
    /// Checks whose query actually executed.
    pub checks_run: usize,
    /// Checks that could not run (query failed); not counted in `checks_run`.
    pub skipped: Vec<SkippedCheck>,
    pub findings: Vec<Finding>,
    pub score: u32,
}

// ---------------------------------------------------------------------------
// HTTP + row helpers
// ---------------------------------------------------------------------------

/// Run a single read-only query against the ClickHouse HTTP interface and
/// parse the `JSONEachRow` response. Forces `readonly=2` + a query timeout as
/// defense-in-depth (every SQL string in this module is a hardcoded SELECT,
/// so this is a belt-and-braces guard, not the only one). Some clusters'
/// monitoring profiles already force fixed settings and reject *any*
/// explicit attempt to (re)set them — even to the same effective value
/// ("Cannot modify '<setting>' setting in readonly mode", Code: 164) — seen
/// live against ClickHouse's public playground for both `readonly` and
/// `max_execution_time`. On that error, retry once with no settings
/// overrides at all rather than failing every check.
pub(crate) async fn ch_query(client: &Client, cfg: &ChConfig, sql: &str) -> Result<Vec<Value>> {
    match ch_query_once(client, cfg, sql, true).await {
        Ok(rows) => Ok(rows),
        Err(err) if err.to_string().contains("Cannot modify") => {
            ch_query_once(client, cfg, sql, false).await
        }
        Err(err) => Err(err),
    }
}

/// Return `raw` with any username and password removed, so a URL such as
/// `http://user:pw@host:8123/` prints as `http://host:8123/`. Input that
/// does not parse returns a fixed placeholder, never the raw text.
pub(crate) fn redact_url(raw: &str) -> String {
    match reqwest::Url::parse(raw) {
        Ok(mut url) => {
            let _ = url.set_username("");
            let _ = url.set_password(None);
            url.to_string()
        }
        Err(_) => "(invalid URL)".to_string(),
    }
}

async fn ch_query_once(
    client: &Client,
    cfg: &ChConfig,
    sql: &str,
    force_settings: bool,
) -> Result<Vec<Value>> {
    let mut params = vec![
        ("query", sql),
        ("database", cfg.database.as_str()),
        ("default_format", "JSONEachRow"),
    ];
    if force_settings {
        params.push(("readonly", "2"));
        params.push(("max_execution_time", "20"));
    }

    // `without_url` drops the request URL from the error, so the chain
    // never shows credentials or the query string.
    let resp = client
        .get(&cfg.url)
        .basic_auth(&cfg.user, Some(&cfg.password))
        .query(&params)
        .send()
        .await
        .map_err(reqwest::Error::without_url)
        .with_context(|| format!("failed to reach ClickHouse at {}", redact_url(&cfg.url)))?;

    let status = resp.status();
    let text = resp.text().await.unwrap_or_default();
    if !status.is_success() {
        bail!("ClickHouse returned {status}: {}", text.trim());
    }

    text.lines()
        .filter(|line| !line.trim().is_empty())
        .map(|line| {
            serde_json::from_str(line)
                .with_context(|| format!("failed to parse ClickHouse response line: {line}"))
        })
        .collect()
}

fn row_f64(row: &Value, key: &str) -> Option<f64> {
    match row.get(key)? {
        Value::Number(n) => n.as_f64(),
        Value::String(s) => s.trim().parse::<f64>().ok(),
        _ => None,
    }
}

fn row_u64(row: &Value, key: &str) -> Option<u64> {
    row_f64(row, key).map(|f| f.max(0.0).round() as u64)
}

fn row_str(row: &Value, key: &str) -> Option<String> {
    row.get(key).and_then(|v| v.as_str()).map(String::from)
}

// ---------------------------------------------------------------------------
// Pure classifiers (thresholds), unit-tested independently of any network
// call. Mirrors apps/dashboard/src/lib/insights/operational-checks.ts's
// split between SQL (collectors) and classification (pure functions).
// ---------------------------------------------------------------------------

fn classify_error_rate(pct: f64) -> Option<Severity> {
    if pct >= 20.0 {
        Some(Severity::Critical)
    } else if pct >= 5.0 {
        Some(Severity::Warning)
    } else {
        None
    }
}

fn classify_slow_p95(ms: f64) -> Option<Severity> {
    if ms >= 30_000.0 {
        Some(Severity::Critical)
    } else if ms >= 5_000.0 {
        Some(Severity::Warning)
    } else {
        None
    }
}

fn classify_fragmented_parts(count: u64) -> Option<Severity> {
    if count >= 1000 {
        Some(Severity::Critical)
    } else if count >= 300 {
        Some(Severity::Warning)
    } else {
        None
    }
}

fn classify_compression(ratio: f64) -> Option<Severity> {
    if ratio >= 0.7 {
        Some(Severity::Notice)
    } else {
        None
    }
}

fn classify_readonly_replicas(count: u64) -> Option<Severity> {
    if count > 0 {
        Some(Severity::Critical)
    } else {
        None
    }
}

fn classify_replication_lag(seconds: f64) -> Option<Severity> {
    if seconds >= 600.0 {
        Some(Severity::Warning)
    } else if seconds >= 60.0 {
        Some(Severity::Notice)
    } else {
        None
    }
}

fn classify_detached_parts(count: u64) -> Option<Severity> {
    if count >= 50 {
        Some(Severity::Warning)
    } else if count >= 10 {
        Some(Severity::Notice)
    } else {
        None
    }
}

fn classify_stuck_mutations(count: u64) -> Option<Severity> {
    if count >= 10 {
        Some(Severity::Critical)
    } else if count >= 1 {
        Some(Severity::Warning)
    } else {
        None
    }
}

fn classify_long_running(seconds: f64) -> Option<Severity> {
    if seconds >= 1800.0 {
        Some(Severity::Critical)
    } else if seconds >= 300.0 {
        Some(Severity::Warning)
    } else {
        None
    }
}

fn classify_failed_dictionaries(count: u64) -> Option<Severity> {
    if count >= 1 {
        Some(Severity::Warning)
    } else {
        None
    }
}

fn classify_disk_usage(pct_used: f64) -> Option<Severity> {
    if pct_used >= 90.0 {
        Some(Severity::Critical)
    } else if pct_used >= 80.0 {
        Some(Severity::Warning)
    } else {
        None
    }
}

/// 100 minus a per-finding severity deduction, floored at 0. Pure so the
/// scoring policy is unit-testable without a ClickHouse connection.
pub fn score_report(findings: &[Finding]) -> u32 {
    let deduction: u32 = findings.iter().map(|f| f.severity.weight()).sum();
    100u32.saturating_sub(deduction)
}

pub fn grade(score: u32) -> &'static str {
    match score {
        90..=100 => "A",
        75..=89 => "B",
        60..=74 => "C",
        40..=59 => "D",
        _ => "F",
    }
}

fn format_duration(seconds: f64) -> String {
    if seconds >= 3600.0 {
        format!("{:.1}h", seconds / 3600.0)
    } else if seconds >= 60.0 {
        format!("{}m", (seconds / 60.0).round() as u64)
    } else {
        format!("{}s", seconds.round() as u64)
    }
}

// ---------------------------------------------------------------------------
// Checks — each is one cheap read-only query (`*_SQL`) + a pure function that
// turns its rows into at most one finding.
// ---------------------------------------------------------------------------

const ERROR_RATE_SQL: &str =
    "SELECT countIf(type = 'ExceptionWhileProcessing') * 100.0 / nullIf(count(), 0) AS value \
         FROM system.query_log WHERE event_time > now() - INTERVAL 1 HOUR";

const SLOW_QUERIES_SQL: &str =
    "SELECT quantile(0.95)(query_duration_ms) AS value FROM system.query_log \
         WHERE type = 'QueryFinish' AND event_time > now() - INTERVAL 1 HOUR";

const FRAGMENTED_PARTS_SQL: &str =
    "SELECT database, table, count() AS value, formatReadableSize(sum(bytes_on_disk)) AS size \
         FROM system.parts WHERE active GROUP BY database, table ORDER BY value DESC LIMIT 1";

const COMPRESSION_SQL: &str = "SELECT database, table, \
         round(sum(data_compressed_bytes) * 1.0 / nullIf(sum(data_uncompressed_bytes), 0), 3) AS value, \
         formatReadableSize(sum(data_uncompressed_bytes)) AS uncompressed \
         FROM system.parts WHERE active GROUP BY database, table \
         HAVING sum(data_uncompressed_bytes) > 1073741824 ORDER BY value DESC LIMIT 1";

const READONLY_REPLICAS_SQL: &str =
    "SELECT count() AS value FROM system.replicas WHERE is_readonly";

const REPLICATION_LAG_SQL: &str = "SELECT max(absolute_delay) AS value FROM system.replicas";

const DETACHED_PARTS_SQL: &str = "SELECT count() AS value FROM system.detached_parts";

const STUCK_MUTATIONS_SQL: &str =
    "SELECT count() AS value FROM system.mutations WHERE is_done = 0 AND latest_fail_reason != ''";

const LONG_RUNNING_QUERY_SQL: &str =
    "SELECT max(elapsed) AS value, countIf(elapsed > 60) AS over_minute FROM system.processes";

const LONG_RUNNING_MERGE_SQL: &str = "SELECT max(elapsed) AS value FROM system.merges";

const FAILED_DICTIONARIES_SQL: &str =
    "SELECT count() AS value FROM system.dictionaries WHERE status = 'FAILED'";

const DISK_USAGE_SQL: &str =
    "SELECT name, round((1 - free_space / nullIf(total_space, 0)) * 100, 1) AS value \
         FROM system.disks ORDER BY value DESC LIMIT 1";

type CheckFn = fn(&[Value]) -> Option<Finding>;

const CHECKS: &[(&str, &str, CheckFn)] = &[
    ("error_rate", ERROR_RATE_SQL, check_error_rate),
    ("slow_queries", SLOW_QUERIES_SQL, check_slow_queries),
    (
        "fragmented_parts",
        FRAGMENTED_PARTS_SQL,
        check_fragmented_parts,
    ),
    ("compression", COMPRESSION_SQL, check_compression),
    (
        "readonly_replicas",
        READONLY_REPLICAS_SQL,
        check_readonly_replicas,
    ),
    (
        "replication_lag",
        REPLICATION_LAG_SQL,
        check_replication_lag,
    ),
    ("detached_parts", DETACHED_PARTS_SQL, check_detached_parts),
    (
        "stuck_mutations",
        STUCK_MUTATIONS_SQL,
        check_stuck_mutations,
    ),
    (
        "long_running_query",
        LONG_RUNNING_QUERY_SQL,
        check_long_running_query,
    ),
    (
        "long_running_merge",
        LONG_RUNNING_MERGE_SQL,
        check_long_running_merge,
    ),
    (
        "failed_dictionaries",
        FAILED_DICTIONARIES_SQL,
        check_failed_dictionaries,
    ),
    ("disk_usage", DISK_USAGE_SQL, check_disk_usage),
];

fn check_error_rate(rows: &[Value]) -> Option<Finding> {
    let value = row_f64(rows.first()?, "value")?;
    let severity = classify_error_rate(value)?;
    Some(Finding {
        id: "error_rate",
        category: "performance",
        severity,
        title: "Query error rate is elevated".into(),
        detail: format!(
            "{:.1}% of queries in the last hour raised an exception. Check running-queries / query_log for the failing patterns.",
            value
        ),
    })
}

fn check_slow_queries(rows: &[Value]) -> Option<Finding> {
    let value = row_f64(rows.first()?, "value")?;
    let severity = classify_slow_p95(value)?;
    Some(Finding {
        id: "slow_queries_p95",
        category: "performance",
        severity,
        title: "Queries are slow (p95)".into(),
        detail: format!(
            "p95 query duration over the last hour is {:.0}ms. Look for missing filters, full scans, or lock contention.",
            value
        ),
    })
}

fn check_fragmented_parts(rows: &[Value]) -> Option<Finding> {
    let row = rows.first()?;
    let count = row_u64(row, "value")?;
    let severity = classify_fragmented_parts(count)?;
    let database = row_str(row, "database").unwrap_or_default();
    let table = row_str(row, "table").unwrap_or_default();
    let size = row_str(row, "size").unwrap_or_default();
    Some(Finding {
        id: "fragmented_parts",
        category: "storage",
        severity,
        title: format!("{database}.{table} is fragmented"),
        detail: format!(
            "{database}.{table} has {count} active parts ({size}). Consider OPTIMIZE or reviewing the partition key to cut merge overhead."
        ),
    })
}

fn check_compression(rows: &[Value]) -> Option<Finding> {
    let row = rows.first()?;
    let ratio = row_f64(row, "value")?;
    let severity = classify_compression(ratio)?;
    let database = row_str(row, "database").unwrap_or_default();
    let table = row_str(row, "table").unwrap_or_default();
    let uncompressed = row_str(row, "uncompressed").unwrap_or_default();
    Some(Finding {
        id: "poor_compression",
        category: "storage",
        severity,
        title: format!("Poor compression on {database}.{table}"),
        detail: format!(
            "{database}.{table} ({uncompressed} uncompressed) compresses to {:.0}% of its size. A better codec (ZSTD/Delta) or column ordering could reclaim storage.",
            ratio * 100.0
        ),
    })
}

fn check_readonly_replicas(rows: &[Value]) -> Option<Finding> {
    let count = row_u64(rows.first()?, "value")?;
    let severity = classify_readonly_replicas(count)?;
    Some(Finding {
        id: "readonly_replicas",
        category: "reliability",
        severity,
        title: format!(
            "{count} replica{} read-only",
            if count == 1 { " is" } else { "s are" }
        ),
        detail: format!(
            "{count} replicated table{} in read-only mode — usually a ZooKeeper/Keeper connectivity problem. Writes to these tables are blocked.",
            if count == 1 { "" } else { "s" }
        ),
    })
}

fn check_replication_lag(rows: &[Value]) -> Option<Finding> {
    let seconds = row_f64(rows.first()?, "value")?;
    let severity = classify_replication_lag(seconds)?;
    Some(Finding {
        id: "replication_lag",
        category: "reliability",
        severity,
        title: "Replication is lagging".into(),
        detail: format!(
            "The most-delayed replica is {} behind. Sustained lag risks stale reads and growing replication queues.",
            format_duration(seconds)
        ),
    })
}

fn check_detached_parts(rows: &[Value]) -> Option<Finding> {
    let count = row_u64(rows.first()?, "value")?;
    let severity = classify_detached_parts(count)?;
    Some(Finding {
        id: "detached_parts",
        category: "storage",
        severity,
        title: format!("{count} detached parts need review"),
        detail: format!(
            "{count} detached parts — usually leftovers from failed merges, ATTACH/DETACH, or corruption. They occupy disk without being queryable."
        ),
    })
}

fn check_stuck_mutations(rows: &[Value]) -> Option<Finding> {
    let count = row_u64(rows.first()?, "value")?;
    let severity = classify_stuck_mutations(count)?;
    Some(Finding {
        id: "stuck_mutations",
        category: "reliability",
        severity,
        title: format!(
            "{count} mutation{} failing to complete",
            if count == 1 { " is" } else { "s are" }
        ),
        detail: format!(
            "{count} mutation{} unfinished with a failure reason set. Stuck mutations block further ALTERs on the affected tables — inspect system.mutations.latest_fail_reason.",
            if count == 1 { " is" } else { "s are" }
        ),
    })
}

fn check_long_running_query(rows: &[Value]) -> Option<Finding> {
    let row = rows.first()?;
    let seconds = row_f64(row, "value")?;
    let severity = classify_long_running(seconds)?;
    let over_minute = row_u64(row, "over_minute").unwrap_or(0);
    Some(Finding {
        id: "long_running_query",
        category: "performance",
        severity,
        title: format!("A query has been running for {}", format_duration(seconds)),
        detail: format!(
            "The longest live query has been running for {}{}. Long-running queries hold locks and memory — check for a runaway scan or missing filter.",
            format_duration(seconds),
            if over_minute > 1 {
                format!(" ({over_minute} queries over a minute)")
            } else {
                String::new()
            }
        ),
    })
}

fn check_long_running_merge(rows: &[Value]) -> Option<Finding> {
    let seconds = row_f64(rows.first()?, "value")?;
    let severity = classify_long_running(seconds)?;
    Some(Finding {
        id: "long_running_merge",
        category: "performance",
        severity,
        title: format!("A merge has been running for {}", format_duration(seconds)),
        detail: format!(
            "The longest in-progress merge has run for {}. Very long merges can starve other merges and grow part counts further.",
            format_duration(seconds)
        ),
    })
}

fn check_failed_dictionaries(rows: &[Value]) -> Option<Finding> {
    let count = row_u64(rows.first()?, "value")?;
    let severity = classify_failed_dictionaries(count)?;
    Some(Finding {
        id: "failed_dictionaries",
        category: "reliability",
        severity,
        title: format!(
            "{count} dictionar{} failed to load",
            if count == 1 { "y" } else { "ies" }
        ),
        detail: format!(
            "{count} dictionar{} in the FAILED state. Queries that read {} will error or fall back — check source connectivity and system.dictionaries.last_exception.",
            if count == 1 { "y is" } else { "ies are" },
            if count == 1 { "it" } else { "them" }
        ),
    })
}

fn check_disk_usage(rows: &[Value]) -> Option<Finding> {
    let row = rows.first()?;
    let pct = row_f64(row, "value")?;
    let severity = classify_disk_usage(pct)?;
    let name = row_str(row, "name").unwrap_or_default();
    Some(Finding {
        id: "disk_usage",
        category: "capacity",
        severity,
        title: format!("Disk '{name}' is {pct:.0}% full"),
        detail: format!(
            "Disk '{name}' is at {pct:.0}% capacity. Running out of disk space blocks merges and inserts — plan a cleanup or expansion."
        ),
    })
}

/// Connect and run every check sequentially (12 short, independent
/// queries — a local run finishes in a couple of seconds). Each check is
/// best-effort: a query failure (missing table, insufficient permission)
/// skips that check rather than aborting the report, and the skip is listed
/// in the report.
pub async fn run_diagnostics(client: &Client, cfg: &ChConfig) -> Result<Report> {
    let version_rows = ch_query(client, cfg, "SELECT version() AS value").await?;
    let version = version_rows
        .first()
        .and_then(|r| row_str(r, "value"))
        .unwrap_or_else(|| "unknown".to_string());

    let uptime_rows = ch_query(client, cfg, "SELECT uptime() AS value").await?;
    let uptime_seconds = uptime_rows
        .first()
        .and_then(|r| row_u64(r, "value"))
        .unwrap_or(0);

    // A check whose query fails (missing table, no SELECT grant) did not run:
    // it is reported as skipped, never as "no finding".
    let mut checks_run = 0;
    let mut skipped = Vec::new();
    let mut findings = Vec::new();
    for (id, sql, classify) in CHECKS {
        match ch_query(client, cfg, sql).await {
            Ok(rows) => {
                checks_run += 1;
                findings.extend(classify(&rows));
            }
            Err(err) => skipped.push(SkippedCheck {
                check: id,
                reason: crate::client::truncate_body(&format!("{err:#}"), 300).unwrap_or_default(),
            }),
        }
    }
    let score = score_report(&findings);

    Ok(Report {
        host: redact_url(&cfg.url),
        version,
        uptime_seconds,
        checks_run,
        skipped,
        findings,
        score,
    })
}

pub fn render_json(report: &Report) -> Result<String> {
    Ok(serde_json::to_string_pretty(report)?)
}

pub fn render_text(report: &Report) -> String {
    let mut out = String::new();
    out.push_str(&format!(
        "chmonitor diagnostics — {}\nClickHouse {} · uptime {}\n\n",
        report.host,
        report.version,
        format_duration(report.uptime_seconds as f64)
    ));
    // A partial run must not read like a full pass: say "N/M checked".
    let coverage = if report.skipped.is_empty() {
        format!("{} checks run", report.checks_run)
    } else {
        format!(
            "{}/{} checked",
            report.checks_run,
            report.checks_run + report.skipped.len()
        )
    };
    out.push_str(&format!(
        "Score: {}/100 ({}) · {} · {} skipped · {} finding{}\n\n",
        report.score,
        grade(report.score),
        coverage,
        report.skipped.len(),
        report.findings.len(),
        if report.findings.len() == 1 { "" } else { "s" }
    ));

    if report.findings.is_empty() {
        if report.skipped.is_empty() {
            out.push_str("No issues found. This cluster looks healthy.\n\n");
        } else if report.checks_run == 0 {
            out.push_str(
                "No checks could run, so the score above is not a health result. \
                 Check the user's SELECT grants on system tables.\n\n",
            );
        } else {
            out.push_str("No issues found by the checks that ran.\n\n");
        }
    } else {
        let mut table = Table::new();
        table.load_preset(UTF8_FULL);
        table.set_header(vec!["Severity", "Category", "Finding", "Detail"]);
        let mut sorted = report.findings.clone();
        sorted.sort_by_key(|f| std::cmp::Reverse(f.severity.weight()));
        for finding in &sorted {
            table.add_row(vec![
                Cell::new(finding.severity.label()).fg(finding.severity.color()),
                Cell::new(finding.category),
                Cell::new(&finding.title),
                Cell::new(&finding.detail),
            ]);
        }
        out.push_str(&format!("{table}\n\n"));
    }

    if !report.skipped.is_empty() {
        out.push_str("Skipped checks (query failed):\n");
        for skip in &report.skipped {
            out.push_str(&format!("  - {}: {}\n", skip.check, skip.reason));
        }
        out.push('\n');
    }

    out.push_str(
        "Deep dive, live charts, and the AI advisor: https://dash.chmonitor.dev (hosted) \
         or self-host: https://docs.chmonitor.dev\n",
    );
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn error_rate_thresholds() {
        assert_eq!(classify_error_rate(1.0), None);
        assert_eq!(classify_error_rate(5.0), Some(Severity::Warning));
        assert_eq!(classify_error_rate(19.9), Some(Severity::Warning));
        assert_eq!(classify_error_rate(20.0), Some(Severity::Critical));
    }

    #[test]
    fn slow_p95_thresholds() {
        assert_eq!(classify_slow_p95(4_999.0), None);
        assert_eq!(classify_slow_p95(5_000.0), Some(Severity::Warning));
        assert_eq!(classify_slow_p95(30_000.0), Some(Severity::Critical));
    }

    #[test]
    fn fragmented_parts_thresholds() {
        assert_eq!(classify_fragmented_parts(299), None);
        assert_eq!(classify_fragmented_parts(300), Some(Severity::Warning));
        assert_eq!(classify_fragmented_parts(1000), Some(Severity::Critical));
    }

    #[test]
    fn compression_threshold_is_notice_only() {
        assert_eq!(classify_compression(0.69), None);
        assert_eq!(classify_compression(0.7), Some(Severity::Notice));
        assert_eq!(classify_compression(0.99), Some(Severity::Notice));
    }

    #[test]
    fn readonly_replicas_any_is_critical() {
        assert_eq!(classify_readonly_replicas(0), None);
        assert_eq!(classify_readonly_replicas(1), Some(Severity::Critical));
    }

    #[test]
    fn replication_lag_thresholds() {
        assert_eq!(classify_replication_lag(59.0), None);
        assert_eq!(classify_replication_lag(60.0), Some(Severity::Notice));
        assert_eq!(classify_replication_lag(600.0), Some(Severity::Warning));
    }

    #[test]
    fn detached_parts_thresholds() {
        assert_eq!(classify_detached_parts(9), None);
        assert_eq!(classify_detached_parts(10), Some(Severity::Notice));
        assert_eq!(classify_detached_parts(50), Some(Severity::Warning));
    }

    #[test]
    fn stuck_mutations_thresholds() {
        assert_eq!(classify_stuck_mutations(0), None);
        assert_eq!(classify_stuck_mutations(1), Some(Severity::Warning));
        assert_eq!(classify_stuck_mutations(10), Some(Severity::Critical));
    }

    #[test]
    fn long_running_thresholds() {
        assert_eq!(classify_long_running(299.0), None);
        assert_eq!(classify_long_running(300.0), Some(Severity::Warning));
        assert_eq!(classify_long_running(1800.0), Some(Severity::Critical));
    }

    #[test]
    fn failed_dictionaries_any_is_warning() {
        assert_eq!(classify_failed_dictionaries(0), None);
        assert_eq!(classify_failed_dictionaries(1), Some(Severity::Warning));
    }

    #[test]
    fn disk_usage_thresholds() {
        assert_eq!(classify_disk_usage(79.9), None);
        assert_eq!(classify_disk_usage(80.0), Some(Severity::Warning));
        assert_eq!(classify_disk_usage(90.0), Some(Severity::Critical));
    }

    #[test]
    fn score_report_deducts_by_severity_and_floors_at_zero() {
        assert_eq!(score_report(&[]), 100);

        let notice = Finding {
            id: "x",
            category: "storage",
            severity: Severity::Notice,
            title: String::new(),
            detail: String::new(),
        };
        assert_eq!(score_report(std::slice::from_ref(&notice)), 98);

        let critical = Finding {
            severity: Severity::Critical,
            ..notice.clone()
        };
        let many_critical = vec![
            critical.clone(),
            critical.clone(),
            critical.clone(),
            critical.clone(),
            critical.clone(),
            critical,
        ];
        assert_eq!(score_report(&many_critical), 0);
    }

    #[test]
    fn grade_bands() {
        assert_eq!(grade(100), "A");
        assert_eq!(grade(90), "A");
        assert_eq!(grade(89), "B");
        assert_eq!(grade(75), "B");
        assert_eq!(grade(74), "C");
        assert_eq!(grade(60), "C");
        assert_eq!(grade(59), "D");
        assert_eq!(grade(40), "D");
        assert_eq!(grade(39), "F");
        assert_eq!(grade(0), "F");
    }

    #[test]
    fn render_text_reports_clean_cluster() {
        let report = Report {
            host: "http://localhost:8123".into(),
            version: "24.8.1.1".into(),
            uptime_seconds: 3725,
            checks_run: 12,
            skipped: vec![],
            findings: vec![],
            score: 100,
        };
        let text = render_text(&report);
        assert!(text.contains("Score: 100/100 (A)"));
        assert!(text.contains("No issues found"));
        assert!(text.contains("1.0h"));
    }

    #[test]
    fn render_text_says_how_many_checks_ran_when_some_were_skipped() {
        let skip = |name: &'static str| SkippedCheck {
            check: name,
            reason: "403".into(),
        };
        let report = Report {
            host: "http://localhost:8123".into(),
            version: "24.8.1.1".into(),
            uptime_seconds: 60,
            checks_run: 8,
            skipped: vec![skip("a"), skip("b")],
            findings: vec![],
            score: 100,
        };
        let text = render_text(&report);
        assert!(text.contains("8/10 checked"), "{text}");
        assert!(text.contains("2 skipped"), "{text}");
        assert!(!text.contains("8 checks run"), "{text}");
    }

    /// Minimal ClickHouse HTTP stub: `answer` maps the raw request line to a
    /// 200 body, or `None` for HTTP 403.
    fn spawn_ch_stub(answer: fn(&str) -> Option<&'static str>) -> String {
        use std::io::{Read, Write};
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}", listener.local_addr().unwrap());
        std::thread::spawn(move || {
            for stream in listener.incoming() {
                let Ok(mut stream) = stream else { continue };
                let mut buf = [0u8; 8192];
                let n = stream.read(&mut buf).unwrap_or(0);
                let request = String::from_utf8_lossy(&buf[..n]).into_owned();
                let line = request.lines().next().unwrap_or_default().to_string();
                let (status, body) = match answer(&line) {
                    Some(body) => ("200 OK", body),
                    None => (
                        "403 Forbidden",
                        "Code: 497. DB::Exception: Not enough privileges",
                    ),
                };
                let _ = write!(
                    stream,
                    "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                    body.len()
                );
            }
        });
        url
    }

    fn stub_cfg(url: String) -> ChConfig {
        ChConfig {
            url,
            user: "default".into(),
            password: String::new(),
            database: "default".into(),
        }
    }

    fn version_and_uptime(line: &str) -> Option<&'static str> {
        if line.contains("version") {
            Some("{\"value\":\"24.8.1.1\"}\n")
        } else if line.contains("uptime") {
            Some("{\"value\":42}\n")
        } else {
            None
        }
    }

    #[tokio::test]
    async fn unrunnable_checks_are_skipped_not_reported_healthy() {
        let cfg = stub_cfg(spawn_ch_stub(version_and_uptime));
        let report = run_diagnostics(&Client::new(), &cfg).await.unwrap();
        assert_eq!(report.checks_run, 0);
        assert_eq!(report.skipped.len(), CHECKS.len());
        assert!(
            report.skipped[0].reason.contains("403"),
            "{:?}",
            report.skipped[0]
        );
        let text = render_text(&report);
        assert!(!text.contains("looks healthy"), "{text}");
        assert!(text.contains("No checks could run"), "{text}");
    }

    #[tokio::test]
    async fn partial_skips_count_only_executed_checks() {
        fn answer(line: &str) -> Option<&'static str> {
            if line.contains("system.disks") {
                Some("")
            } else {
                version_and_uptime(line)
            }
        }
        let cfg = stub_cfg(spawn_ch_stub(answer));
        let report = run_diagnostics(&Client::new(), &cfg).await.unwrap();
        assert_eq!(report.checks_run, 1);
        assert_eq!(report.skipped.len(), CHECKS.len() - 1);
        let text = render_text(&report);
        assert!(!text.contains("looks healthy"), "{text}");
        assert!(text.contains("Skipped checks"), "{text}");
    }

    #[tokio::test]
    async fn report_host_never_prints_userinfo() {
        let url = spawn_ch_stub(version_and_uptime);
        let with_userinfo = url.replacen("http://", "http://u:secretpw@", 1);
        let cfg = stub_cfg(with_userinfo);
        let report = run_diagnostics(&Client::new(), &cfg).await.unwrap();
        assert!(!report.host.contains("secretpw"), "{}", report.host);
        // The parser normalises an empty path to "/".
        assert_eq!(report.host, format!("{url}/"));
    }

    #[tokio::test]
    async fn connect_error_never_prints_userinfo() {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        drop(listener);
        let cfg = stub_cfg(format!("http://u:secretpw@127.0.0.1:{port}/"));
        let err = run_diagnostics(&Client::new(), &cfg).await.unwrap_err();
        let msg = format!("{err:#}");
        assert!(!msg.contains("secretpw"), "{msg}");
        assert!(msg.contains("failed to reach ClickHouse"), "{msg}");
    }

    #[test]
    fn redact_url_strips_userinfo() {
        assert_eq!(redact_url("http://u:p@h:8123/"), "http://h:8123/");
        assert_eq!(redact_url("http://h:8123/"), "http://h:8123/");
        assert_eq!(redact_url("not a url"), "(invalid URL)");
    }

    #[test]
    fn render_json_round_trips_findings() {
        let report = Report {
            host: "http://localhost:8123".into(),
            version: "24.8.1.1".into(),
            uptime_seconds: 10,
            checks_run: 12,
            skipped: vec![],
            findings: vec![Finding {
                id: "detached_parts",
                category: "storage",
                severity: Severity::Notice,
                title: "10 detached parts need review".into(),
                detail: "detail".into(),
            }],
            score: 98,
        };
        let json = render_json(&report).expect("serializes");
        assert!(json.contains("\"severity\": \"notice\""));
        assert!(json.contains("\"id\": \"detached_parts\""));
    }
}
