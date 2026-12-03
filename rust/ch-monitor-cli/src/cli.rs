//! Clap definitions for `chm` / `chmonitor`.

use std::path::PathBuf;

use clap::{Args, Parser, Subcommand, ValueEnum};

#[derive(Parser, Debug, Clone)]
#[command(
    name = "chm",
    version = concat!(env!("CARGO_PKG_VERSION"), " (", env!("CHM_TARGET"), ")"),
    about = "chmonitor CLI (`chm` / `chmonitor`) — live TUI by default",
    after_help = "Run `chm` with no subcommand to open the live TUI. Pipes, CI, agents, `--json`, and `--no-tui` print a snapshot instead. Direct cluster: `chm --ch-host http://localhost:8123` or `chm add` / `chm use`. `chm --help` / `chm help` / `chm -h` print this help."
)]
pub struct Cli {
    /// Path to config.toml (default ~/.config/chm/config.toml)
    #[arg(long, env = "CHM_CONFIG", global = true)]
    pub config: Option<PathBuf>,

    /// Dashboard base URL (default https://dash.chmonitor.dev)
    #[arg(long, env = "CHM_BASE_URL", global = true)]
    pub base_url: Option<String>,

    /// Dashboard host id (default 0)
    #[arg(long, env = "CHM_HOST_ID", global = true)]
    pub host_id: Option<u32>,

    /// Dashboard API key (sent as x-api-key)
    #[arg(long, env = "CHM_API_KEY", global = true)]
    pub api_key: Option<String>,

    /// Bearer token (sent as Authorization: Bearer …)
    #[arg(long, env = "CHM_TOKEN", global = true)]
    pub token: Option<String>,

    /// Release channel for self-update (stable|beta)
    #[arg(long, env = "CHM_CHANNEL", global = true, value_enum)]
    pub channel: Option<Channel>,

    /// Print machine-readable JSON where supported
    #[arg(long, global = true)]
    pub json: bool,

    /// Suppress non-essential stderr output
    #[arg(long, short = 'q', global = true)]
    pub quiet: bool,

    /// Assume yes for confirmation prompts
    #[arg(long, short = 'y', global = true)]
    pub yes: bool,

    /// Enable verbose debug logging on stderr
    #[arg(long, global = true)]
    pub debug: bool,

    /// Never open the alt-screen TUI; print a one-shot snapshot (agents/CI).
    #[arg(long, env = "CHM_NO_TUI", global = true)]
    pub no_tui: bool,

    #[command(flatten)]
    pub clickhouse: ClickHouseArgs,

    /// Omit to open the live TUI (same as `chm tui`).
    #[command(subcommand)]
    pub command: Option<Commands>,
}

/// Direct ClickHouse HTTP connection (`chm --ch-host` / `chm doctor --ch-host`).
#[derive(Args, Debug, Clone, Default)]
pub struct ClickHouseArgs {
    /// ClickHouse HTTP interface URL, e.g. http://localhost:8123.
    /// Opens the TUI (and doctor scan) without a chmonitor dashboard.
    #[arg(long, env = "CLICKHOUSE_HOST", global = true)] // pragma: allowlist secret
    pub ch_host: Option<String>,
    #[arg(
        long,
        env = "CLICKHOUSE_USER", // pragma: allowlist secret
        global = true,
        default_value = "default" // pragma: allowlist secret
    )]
    pub ch_user: String,
    #[arg(long, env = "CLICKHOUSE_PASSWORD", global = true, default_value = "")]
    // pragma: allowlist secret
    pub ch_password: String,
    #[arg(
        long,
        env = "CLICKHOUSE_DATABASE", // pragma: allowlist secret
        global = true,
        default_value = "default" // pragma: allowlist secret
    )]
    pub ch_database: String,
}

impl ClickHouseArgs {
    pub fn has_cluster_host(&self) -> bool {
        self.ch_host.as_ref().is_some_and(|h| !h.trim().is_empty())
    }

    pub fn to_ch_config(&self) -> Option<crate::diagnose::ChConfig> {
        let host = self.ch_host.as_ref()?.trim();
        if host.is_empty() {
            return None;
        }
        let first = host.split(',').next().map(str::trim).unwrap_or(host);
        let url = if first.starts_with("http://") || first.starts_with("https://") {
            first.to_string()
        } else {
            format!("http://{first}")
        };
        Some(crate::diagnose::ChConfig {
            url,
            user: self.ch_user.clone(),
            password: self.ch_password.clone(),
            database: self.ch_database.clone(),
        })
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
pub enum Channel {
    Stable,
    Beta,
}

impl Channel {
    pub fn as_str(self) -> &'static str {
        match self {
            Channel::Stable => "stable",
            Channel::Beta => "beta",
        }
    }
}

impl std::fmt::Display for Channel {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.as_str())
    }
}

#[derive(Subcommand, Debug, Clone)]
pub enum Commands {
    /// Sign in / out — auto-detects open API, device login, or API key
    Auth(AuthArgs),
    /// Show or edit local CLI config (no subcommand: interactive dialog)
    Config(ConfigArgs),
    /// List or open Overview / saved dashboards
    Dashboard(DashboardArgs),
    /// Save a local named database connection (no network)
    #[command(visible_alias = "connect")]
    Add(AddConnectionArgs),
    /// List local named connections (not dashboard hosts)
    Ls,
    /// Set the active local connection
    Use {
        /// Connection name from `chm ls`
        name: String,
    },
    /// Remove a local named connection
    Rm {
        /// Connection name from `chm ls`
        name: String,
    },
    /// List hosts from a running chmonitor dashboard
    Hosts,
    /// Open the dashboard (or a path) in the browser
    Link {
        /// Optional path under the dashboard base URL (e.g. /overview)
        path: Option<String>,
    },
    /// Fetch a named chart from the dashboard API
    Chart {
        /// Chart name, e.g. query-count
        name: String,
        /// Max rows to print
        #[arg(long, default_value_t = 20)]
        limit: usize,
    },
    /// Fetch a named table from the dashboard API
    Table {
        /// Table name, e.g. running-queries
        name: String,
        /// Max rows to print
        #[arg(long, default_value_t = 20)]
        limit: usize,
        /// Print column names / query-config metadata (SQL hint when available)
        #[arg(long)]
        explain: bool,
    },
    /// Live terminal UI (same as running `chm` with no subcommand). Enters alt-screen.
    Tui(TuiArgs),
    /// Stream a chat reply from the dashboard AI agent
    Chat {
        /// Prompt text (reads stdin when omitted)
        message: Option<String>,
    },
    /// One-shot agent request (non-interactive)
    Agent {
        /// Prompt text (reads stdin when omitted)
        prompt: Option<String>,
        /// Model id override
        #[arg(long)]
        model: Option<String>,
    },
    /// List or print built-in prompt packs
    Prompt(PromptArgs),
    /// Export or inspect audit events
    Audit(AuditArgs),
    /// Cluster health scan (with --ch-host) or CLI + dashboard connectivity.
    ///
    /// With `--ch-host`, runs a zero-signup read-only cluster health report.
    /// Without a host, checks local CLI + dashboard connectivity.
    Doctor(DoctorArgs),
    /// Update chm to the latest GitHub release (self-update).
    ///
    /// Prints current -> target version, verifies sha256, and atomically
    /// replaces this binary. Never invokes sudo: checksum, permission, and
    /// unsupported-target failures print a copy-pasteable fallback
    /// (`scripts/install.sh` or `cargo install chmonitor`).
    /// `--beta` / `--stable` switch the saved channel and then update.
    Update(UpdateArgs),
}

/// Flags for `chm add` / `chm connect`.
#[derive(Args, Debug, Clone)]
pub struct AddConnectionArgs {
    #[arg(
        help = "Database URL. ClickHouse HTTP `http(s)://[user:pass@]host:8123[/db]` (or `--ch-host` style `host:8123`), Postgres `postgres://` / `postgresql://`." // pragma: allowlist secret
    )]
    pub url: String,
    /// Connection name (default: derived from host / database)
    #[arg(long, short = 'n')]
    pub name: Option<String>,
}

/// Flags for `chm` / `chm tui`.
#[derive(Args, Debug, Clone)]
pub struct TuiArgs {
    /// Extra chart to include on the Overview grid
    pub chart: Option<String>,
    /// On a small terminal, start focused on the overview pane
    #[arg(long)]
    pub overview: bool,
    /// Table name (default: running-queries)
    #[arg(long, default_value = "running-queries")]
    pub table: String,
    /// Page size when fetching the table pane
    #[arg(long, default_value_t = 15)]
    pub page_size: usize,
}

impl Default for TuiArgs {
    fn default() -> Self {
        Self {
            chart: None,
            overview: false,
            table: "running-queries".to_string(),
            page_size: 15,
        }
    }
}

/// Flags for `chm doctor`.
#[derive(Args, Debug, Clone)]
pub struct DoctorArgs {
    /// Print the cluster-scan report as JSON instead of a table.
    #[arg(long)]
    pub json: bool,
}

/// Flags for `chm update`.
#[derive(Args, Debug, Clone)]
pub struct UpdateArgs {
    /// Only check whether an update is available; exit 1 if one exists.
    #[arg(long)]
    pub check: bool,
    /// Install a specific release tag, e.g. chm-v0.2.0.
    #[arg(long)]
    pub version: Option<String>,
    /// Install from the beta channel and persist `channel = "beta"` in user config.
    #[arg(long, conflicts_with = "stable")]
    pub beta: bool,
    /// Install from stable and persist `channel = "stable"` in user config.
    #[arg(long, conflicts_with = "beta")]
    pub stable: bool,
}

#[derive(Args, Debug, Clone)]
pub struct AuthArgs {
    #[command(subcommand)]
    pub command: AuthCommand,
}

#[derive(Subcommand, Debug, Clone)]
pub enum AuthCommand {
    /// Sign in (auto-detects none / device / api_key)
    Login(AuthLoginArgs),
    /// Clear stored credentials
    Logout,
    /// Show whether a token/api-key is configured
    Status,
    /// Print the stored bearer token to stdout (for CI)
    Token,
}

#[derive(Args, Debug, Clone)]
pub struct AuthLoginArgs {
    /// API key to store when the dashboard requires key auth (skips prompt)
    #[arg(long, env = "CHM_API_KEY")]
    pub api_key: Option<String>,
}

#[derive(Args, Debug, Clone)]
pub struct ConfigArgs {
    /// Omit to open the interactive config dialog.
    #[command(subcommand)]
    pub command: Option<ConfigCommand>,
}

#[derive(Args, Debug, Clone)]
pub struct DashboardArgs {
    #[command(subcommand)]
    pub command: DashboardCommand,
}

#[derive(Subcommand, Debug, Clone)]
pub enum DashboardCommand {
    /// List dashboards; Enter opens the TUI (or print names when piped / --json)
    List,
    /// Open a dashboard by name in the TUI
    Open {
        /// Dashboard name (`Overview` or a saved name)
        name: String,
    },
}

#[derive(Subcommand, Debug, Clone)]
pub enum ConfigCommand {
    /// Print config files, inherit order, and resolved values
    Show,
    /// Print the user config file path
    Path,
    /// Set a key in the user config file
    Set {
        /// Config key (base_url, host_id, api_key, default_chart, channel)
        key: String,
        /// Value to write
        value: String,
    },
}

#[derive(Args, Debug, Clone)]
pub struct PromptArgs {
    #[command(subcommand)]
    pub command: PromptCommand,
}

#[derive(Subcommand, Debug, Clone)]
pub enum PromptCommand {
    /// List built-in prompt packs
    List,
    /// Print a built-in prompt by name
    Show {
        /// Prompt pack name
        name: String,
    },
}

#[derive(Args, Debug, Clone)]
pub struct AuditArgs {
    #[command(subcommand)]
    pub command: AuditCommand,
}

#[derive(Subcommand, Debug, Clone)]
pub enum AuditCommand {
    /// Export audit events as CSV (JSON rows with --json). Org admins only.
    Export {
        /// Start of the range (ISO-8601 or YYYY-MM-DD; default: 30 days ago)
        #[arg(long)]
        from: Option<String>,
        /// End of the range (ISO-8601 or YYYY-MM-DD, inclusive; default: now)
        #[arg(long)]
        to: Option<String>,
    },
}
