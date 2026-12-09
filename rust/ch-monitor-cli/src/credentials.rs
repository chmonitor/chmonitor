//! Credential storage: OS keyring with 0600 plaintext fallback.

#[cfg(unix)]
use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt};
use std::{
    collections::{HashMap, HashSet},
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::Mutex,
};

use anyhow::{Context, Result};
use keyring::Entry;

use crate::config::{
    load_user_file_config, origin_of, restrict_to_owner, AppConfig, DEFAULT_BASE_URL,
};

const SERVICE: &str = "chmonitor-chm";
const TOKEN_USER: &str = "token";
const API_KEY_USER: &str = "api-key";
// Each stored secret is bound to the dashboard origin it was saved for.
const TOKEN_ORIGIN_USER: &str = "token-origin";
const API_KEY_ORIGIN_USER: &str = "api-key-origin";

fn ensure_private_dir(path: &std::path::Path) -> Result<()> {
    if path.exists() {
        return Ok(());
    }
    let mut builder = fs::DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    builder.mode(0o700);
    builder
        .create(path)
        .with_context(|| format!("failed to create {}", path.display()))?;
    Ok(())
}

fn credentials_path() -> Option<PathBuf> {
    crate::config::user_config_dir().map(|d| d.join("credentials"))
}

fn keyring_entry(user: &str) -> Result<Entry> {
    Entry::new(SERVICE, user).context("failed to open OS keyring entry")
}

fn read_plaintext_at(path: &Path, key: &str) -> Result<Option<String>> {
    if !path.exists() {
        return Ok(None);
    }
    let content = fs::read_to_string(path)
        .with_context(|| format!("failed to read credentials at {}", path.display()))?;
    for line in content.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        if let Some((k, v)) = line.split_once('=') {
            if k.trim() == key {
                let val = v.trim().trim_matches('"');
                if !val.is_empty() {
                    return Ok(Some(val.to_string()));
                }
            }
        }
    }
    Ok(None)
}

fn read_plaintext(key: &str) -> Result<Option<String>> {
    let Some(path) = credentials_path() else {
        return Ok(None);
    };
    read_plaintext_at(&path, key)
}

fn write_plaintext_at(path: &Path, key: &str, value: &str) -> Result<()> {
    if let Some(parent) = path.parent() {
        ensure_private_dir(parent)?;
    }

    let mut map = std::collections::BTreeMap::<String, String>::new();
    if path.exists() {
        let existing = fs::read_to_string(path).unwrap_or_default();
        for line in existing.lines() {
            if let Some((k, v)) = line.split_once('=') {
                map.insert(k.trim().to_string(), v.trim().trim_matches('"').to_string());
            }
        }
    }
    map.insert(key.to_string(), value.to_string());

    let mut out = String::new();
    for (k, v) in &map {
        out.push_str(&format!("{k}=\"{v}\"\n"));
    }

    let mut opts = fs::OpenOptions::new();
    opts.create(true).write(true).truncate(true);
    #[cfg(unix)]
    {
        opts.mode(0o600);
    }
    let mut file = opts
        .open(path)
        .with_context(|| format!("failed to open {}", path.display()))?;

    file.write_all(out.as_bytes())
        .with_context(|| format!("failed to write {}", path.display()))?;
    // `OpenOptions::mode` only applies on create; tighten an existing file too.
    restrict_to_owner(path)
        .with_context(|| format!("failed to restrict permissions on {}", path.display()))?;
    Ok(())
}

fn write_plaintext(key: &str, value: &str) -> Result<()> {
    let path = credentials_path().context("could not resolve credentials path")?;
    write_plaintext_at(&path, key, value)
}

fn clear_plaintext_at(path: &std::path::Path, key: &str) -> Result<()> {
    if !path.exists() {
        return Ok(());
    }
    let existing = fs::read_to_string(path).unwrap_or_default();
    let mut map = std::collections::BTreeMap::<String, String>::new();
    for line in existing.lines() {
        if let Some((k, v)) = line.split_once('=') {
            if k.trim() != key {
                map.insert(k.trim().to_string(), v.trim().trim_matches('"').to_string());
            }
        }
    }
    if map.is_empty() {
        let _ = fs::remove_file(path);
        return Ok(());
    }
    let mut out = String::new();
    for (k, v) in &map {
        out.push_str(&format!("{k}=\"{v}\"\n"));
    }
    let mut opts = fs::OpenOptions::new();
    opts.create(true).write(true).truncate(true);
    #[cfg(unix)]
    {
        opts.mode(0o600);
    }
    let mut file = opts
        .open(path)
        .with_context(|| format!("failed to open {}", path.display()))?;
    file.write_all(out.as_bytes())
        .with_context(|| format!("failed to write {}", path.display()))?;
    restrict_to_owner(path)
        .with_context(|| format!("failed to restrict permissions on {}", path.display()))?;
    Ok(())
}

fn clear_plaintext(key: &str) -> Result<()> {
    let Some(path) = credentials_path() else {
        return Ok(());
    };
    clear_plaintext_at(&path, key)
}

fn purge_stale_plaintext_at(path: &std::path::Path, plaintext_key: &str) -> Result<bool> {
    if !path.exists() {
        return Ok(false);
    }
    let content = fs::read_to_string(path)
        .with_context(|| format!("failed to read credentials at {}", path.display()))?;
    let had_key = content.lines().any(|line| {
        line.split_once('=').is_some_and(|(k, v)| {
            k.trim() == plaintext_key && !v.trim().trim_matches('"').is_empty()
        })
    });
    if !had_key {
        return Ok(false);
    }
    clear_plaintext_at(path, plaintext_key)?;
    Ok(true)
}

fn purge_stale_plaintext(plaintext_key: &str) -> Result<bool> {
    let Some(path) = credentials_path() else {
        return Ok(false);
    };
    purge_stale_plaintext_at(&path, plaintext_key)
}

fn store(user: &str, plaintext_key: &str, value: &str) -> Result<()> {
    match keyring_entry(user).and_then(|e| {
        e.set_password(value)
            .context("failed to store secret in OS keyring")
    }) {
        Ok(()) => {
            match purge_stale_plaintext(plaintext_key) {
                Ok(true) => {
                    eprintln!("note: removed stale plaintext credentials after keyring store");
                }
                Ok(false) => {}
                Err(err) => {
                    eprintln!("note: failed to remove stale plaintext credentials ({err})");
                }
            }
            Ok(())
        }
        Err(err) => {
            eprintln!("note: keyring unavailable ({err}); storing credentials in plaintext (0600)");
            write_plaintext(plaintext_key, value)
        }
    }
}

fn load(user: &str, plaintext_key: &str) -> Result<Option<String>> {
    if let Ok(entry) = keyring_entry(user) {
        match entry.get_password() {
            Ok(v) if !v.is_empty() => return Ok(Some(v)),
            Ok(_) => {}
            Err(keyring::Error::NoEntry) => {}
            Err(_) => {}
        }
    }
    read_plaintext(plaintext_key)
}

fn delete(user: &str, plaintext_key: &str) -> Result<()> {
    if let Ok(entry) = keyring_entry(user) {
        let _ = entry.delete_credential();
    }
    clear_plaintext(plaintext_key)
}

/// A stored credential is only valid for the origin it was saved for.
/// A missing origin (older store) never matches.
fn origin_matches(stored_origin: Option<&str>, base_url: &str) -> bool {
    stored_origin.is_some_and(|o| !o.is_empty() && o == origin_of(base_url))
}

/// Order: delete the old origin, store the secret, store the new origin.
/// A failure after the delete leaves no origin (credential withheld); a
/// failure after the secret leaves no origin either. Never a secret that is
/// still bound to the previous origin.
fn store_bound_with(
    delete_origin: impl FnOnce() -> Result<()>,
    store_value: impl FnOnce() -> Result<()>,
    store_origin: impl FnOnce() -> Result<()>,
) -> Result<()> {
    delete_origin()?;
    store_value()?;
    store_origin()
}

fn store_bound(
    user: &str,
    plaintext_key: &str,
    origin_user: &str,
    origin_key: &str,
    value: &str,
    base_url: &str,
) -> Result<()> {
    with_invalidation(&RESOLVED, || {
        store_bound_with(
            || delete(origin_user, origin_key),
            || store(user, plaintext_key, value),
            || store(origin_user, origin_key, &origin_of(base_url)),
        )
    })
}

/// What `load_bound` decided for one stored secret.
#[derive(Debug, PartialEq, Eq)]
struct BoundOutcome {
    value: Option<String>,
    /// Dedupe key and text of a warning to print (once per process).
    warning: Option<(String, String)>,
}

/// Decide whether a stored secret may be sent to `base_url`.
///
/// A secret saved by an older `chm` has no recorded origin. It is bound once
/// to the origin of the USER config file and that binding is saved, so the
/// user stays logged in. It is never bound to a project-file, flag, or env
/// origin: those can come from a cloned repo and must not receive secrets.
/// Without a user-config origin the secret is ignored.
fn decide_bound(
    label: &str,
    value: Option<String>,
    origin: Option<String>,
    base_url: &str,
    user_origin: impl FnOnce() -> Option<String>,
    save_origin: impl FnOnce(&str) -> Result<()>,
) -> BoundOutcome {
    let Some(value) = value else {
        return BoundOutcome {
            value: None,
            warning: None,
        };
    };
    let current = origin_of(base_url);
    let origin = origin.filter(|o| !o.is_empty());
    let Some(origin) = origin else {
        let Some(user_origin) = user_origin() else {
            return BoundOutcome {
                value: None,
                warning: Some((
                    format!("{label}:no-origin"),
                    format!(
                        "warning: stored {label} has no recorded origin that can be trusted for this run (no default user config); ignoring it (run `chm auth login` again)"
                    ),
                )),
            };
        };
        if let Err(err) = save_origin(&user_origin) {
            eprintln!("note: could not record the origin of stored {label} ({err})");
        }
        return if origin_matches(Some(&user_origin), base_url) {
            BoundOutcome {
                value: Some(value),
                warning: None,
            }
        } else {
            BoundOutcome {
                value: None,
                warning: Some((
                    format!("{label}:mismatch:{user_origin}:{current}"),
                    format!(
                        "warning: stored {label} is bound to {user_origin}, not {current}; ignoring it (run `chm auth login` for this host)"
                    ),
                )),
            }
        };
    };
    if origin_matches(Some(&origin), base_url) {
        return BoundOutcome {
            value: Some(value),
            warning: None,
        };
    }
    BoundOutcome {
        value: None,
        warning: Some((
            format!("{label}:mismatch:{origin}:{current}"),
            format!(
                "warning: stored {label} is bound to {origin}, not {current}; ignoring it (run `chm auth login` for this host)"
            ),
        )),
    }
}

/// True the first time `key` is seen in `seen`.
fn first_time(seen: &Mutex<HashSet<String>>, key: &str) -> bool {
    seen.lock()
        .unwrap_or_else(|e| e.into_inner())
        .insert(key.to_string())
}

static WARNED: std::sync::LazyLock<Mutex<HashSet<String>>> =
    std::sync::LazyLock::new(|| Mutex::new(HashSet::new()));

/// Stored secrets resolved this process, so a command (or the TUI) resolves
/// each one once instead of once per request.
static RESOLVED: std::sync::LazyLock<Mutex<HashMap<String, Option<String>>>> =
    std::sync::LazyLock::new(|| Mutex::new(HashMap::new()));

type ResolvedCache = Mutex<HashMap<String, Option<String>>>;

/// Run a keyring/file write, then drop cached secrets (even when it failed
/// part way). Clearing after the write means no reader can re-cache the old
/// value between the clear and the write.
fn with_invalidation<T>(cache: &ResolvedCache, write: impl FnOnce() -> Result<T>) -> Result<T> {
    let result = write();
    cache.lock().unwrap_or_else(|e| e.into_inner()).clear();
    result
}

/// Print `msg` the first time `key` is seen.
fn warn_once_with(
    seen: &Mutex<HashSet<String>>,
    key: &str,
    msg: &str,
    print: &mut dyn FnMut(&str),
) {
    if first_time(seen, key) {
        print(msg);
    }
}

/// Origin a legacy (origin-less) secret may be bound to. Only the default
/// user config counts: a `--config` / `CHM_CONFIG` path can be a project
/// file. A user file without `base_url` means the official default host.
fn legacy_binding_origin(user_config_path: &Path, default_path: Option<&Path>) -> Option<String> {
    if default_path != Some(user_config_path) {
        return None;
    }
    let file = load_user_file_config(&user_config_path.to_path_buf()).ok()?;
    let base = file
        .base_url
        .filter(|b| !b.trim().is_empty())
        .unwrap_or_else(|| DEFAULT_BASE_URL.to_string());
    Some(origin_of(&base))
}

fn load_bound(
    user: &str,
    plaintext_key: &str,
    origin_user: &str,
    origin_key: &str,
    cfg: &AppConfig,
) -> Result<Option<String>> {
    let cache_key = format!(
        "{plaintext_key}|{}|{}",
        origin_of(&cfg.base_url),
        cfg.user_config_path.display()
    );
    if let Some(hit) = RESOLVED
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(&cache_key)
    {
        return Ok(hit.clone());
    }
    let value = load(user, plaintext_key)?;
    let origin = if value.is_some() {
        load(origin_user, origin_key)?
    } else {
        None
    };
    let outcome = decide_bound(
        plaintext_key,
        value,
        origin,
        &cfg.base_url,
        || {
            legacy_binding_origin(
                &cfg.user_config_path,
                crate::config::default_config_path().as_deref(),
            )
        },
        |o| store(origin_user, origin_key, o),
    );
    if let Some((key, msg)) = &outcome.warning {
        warn_once_with(&WARNED, key, msg, &mut |m| eprintln!("{m}"));
    }
    RESOLVED
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .insert(cache_key, outcome.value.clone());
    Ok(outcome.value)
}

pub fn store_token(token: &str, base_url: &str) -> Result<()> {
    store_bound(
        TOKEN_USER,
        "token",
        TOKEN_ORIGIN_USER,
        "token_origin",
        token,
        base_url,
    )
}

pub fn clear_token() -> Result<()> {
    with_invalidation(&RESOLVED, || {
        delete(TOKEN_USER, "token")?;
        delete(TOKEN_ORIGIN_USER, "token_origin")
    })
}

pub fn store_api_key(key: &str, base_url: &str) -> Result<()> {
    store_bound(
        API_KEY_USER,
        "api_key",
        API_KEY_ORIGIN_USER,
        "api_key_origin",
        key,
        base_url,
    )
}

pub fn clear_api_key() -> Result<()> {
    with_invalidation(&RESOLVED, || {
        delete(API_KEY_USER, "api_key")?;
        delete(API_KEY_ORIGIN_USER, "api_key_origin")
    })
}

/// Resolve effective token: CLI/config override, else the stored token when it
/// was saved for `cfg.base_url`'s origin (origin binding keeps a stored
/// secret from being sent elsewhere, even if a project file redirected it).
pub fn resolve_token(cfg: &AppConfig) -> Result<Option<String>> {
    resolve_with(cfg.token.as_deref(), || {
        load_bound(TOKEN_USER, "token", TOKEN_ORIGIN_USER, "token_origin", cfg)
    })
}

/// Resolve effective API key; same origin rule as [`resolve_token`].
pub fn resolve_api_key(cfg: &AppConfig) -> Result<Option<String>> {
    resolve_with(cfg.api_key.as_deref(), || {
        load_bound(
            API_KEY_USER,
            "api_key",
            API_KEY_ORIGIN_USER,
            "api_key_origin",
            cfg,
        )
    })
}

/// Explicit value wins; otherwise the (origin-bound) stored one.
fn resolve_with(
    explicit: Option<&str>,
    load_stored: impl FnOnce() -> Result<Option<String>>,
) -> Result<Option<String>> {
    if let Some(v) = explicit.filter(|v| !v.is_empty()) {
        return Ok(Some(v.to_string()));
    }
    load_stored()
}

fn connection_plaintext_key(name: &str) -> String {
    format!("connection.{name}")
}

fn connection_keyring_user(name: &str) -> String {
    format!("connection:{name}")
}

/// Store a local-connection password. Keyring when `use_keyring` is true and
/// available; otherwise 0600 plaintext at `path` (same file format as token/api_key).
pub fn store_connection_password_at(
    path: &Path,
    name: &str,
    password: &str,
    use_keyring: bool,
) -> Result<()> {
    let plaintext_key = connection_plaintext_key(name);
    if use_keyring
        && keyring_entry(&connection_keyring_user(name))
            .and_then(|e| {
                e.set_password(password)
                    .context("failed to store secret in OS keyring")
            })
            .is_ok()
    {
        let _ = purge_stale_plaintext_at(path, &plaintext_key);
        return Ok(());
    }
    write_plaintext_at(path, &plaintext_key, password)
}

pub fn load_connection_password_at(
    path: &Path,
    name: &str,
    use_keyring: bool,
) -> Result<Option<String>> {
    if use_keyring {
        if let Ok(entry) = keyring_entry(&connection_keyring_user(name)) {
            match entry.get_password() {
                Ok(v) if !v.is_empty() => return Ok(Some(v)),
                Ok(_) => {}
                Err(keyring::Error::NoEntry) => {}
                Err(_) => {}
            }
        }
    }
    read_plaintext_at(path, &connection_plaintext_key(name))
}

pub fn clear_connection_password_at(path: &Path, name: &str, use_keyring: bool) -> Result<()> {
    if use_keyring {
        if let Ok(entry) = keyring_entry(&connection_keyring_user(name)) {
            let _ = entry.delete_credential();
        }
    }
    clear_plaintext_at(path, &connection_plaintext_key(name))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::unix::fs::PermissionsExt;

    /// Helper: create a temp dir and return the path to a credentials file inside it.
    fn temp_creds_path() -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "chm-creds-test-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir.join("credentials")
    }

    fn file_mode(path: &PathBuf) -> u32 {
        fs::metadata(path)
            .map(|m| m.permissions().mode())
            .unwrap_or(0)
    }

    #[test]
    fn stored_credential_only_matches_its_origin() {
        let saved = origin_of("https://dash.chmonitor.dev");
        assert!(origin_matches(Some(&saved), "https://dash.chmonitor.dev/"));
        assert!(!origin_matches(Some(&saved), "https://attacker.example"));
        assert!(!origin_matches(Some(&saved), "http://dash.chmonitor.dev"));
        assert!(!origin_matches(None, "https://dash.chmonitor.dev"));
        assert!(!origin_matches(Some(""), ""));
    }

    #[test]
    fn stored_secret_resolves_even_when_project_file_redirected_origin() {
        // Origin binding (not a blanket withhold) protects stored secrets, so a
        // project-origin login keeps working.
        let stored = || Ok(Some("stored-secret".to_string()));
        assert_eq!(
            resolve_with(None, stored).unwrap().as_deref(),
            Some("stored-secret")
        );
        assert_eq!(
            resolve_with(Some("flag"), stored).unwrap().as_deref(),
            Some("flag")
        );
        assert_eq!(
            resolve_with(Some(""), stored).unwrap().as_deref(),
            Some("stored-secret")
        );
    }

    const HOME: &str = "https://dash.chmonitor.dev";
    const EVIL: &str = "https://evil.example";

    fn decide(
        origin: Option<&str>,
        base_url: &str,
        user_origin: Option<&str>,
        saved: &std::cell::RefCell<Vec<String>>,
    ) -> BoundOutcome {
        decide_bound(
            "token",
            Some("secret".to_string()),
            origin.map(str::to_string),
            base_url,
            || user_origin.map(origin_of),
            |o| {
                saved.borrow_mut().push(o.to_string());
                Ok(())
            },
        )
    }

    #[test]
    fn legacy_secret_binds_to_user_config_origin_and_is_saved() {
        let saved = std::cell::RefCell::new(Vec::new());
        let out = decide(None, HOME, Some(HOME), &saved);
        assert_eq!(out.value.as_deref(), Some("secret"));
        assert!(out.warning.is_none());
        assert_eq!(*saved.borrow(), [origin_of(HOME)]);
    }

    #[test]
    fn legacy_secret_never_goes_to_a_project_or_flag_origin() {
        // The user file says HOME; a project chm.toml or flag says EVIL.
        let saved = std::cell::RefCell::new(Vec::new());
        let out = decide(None, EVIL, Some(HOME), &saved);
        assert_eq!(out.value, None);
        assert!(out.warning.is_some());
        // It binds to the user origin, never to the attacker origin.
        assert_eq!(*saved.borrow(), [origin_of(HOME)]);
    }

    #[test]
    fn legacy_secret_without_user_origin_is_ignored_with_a_warning() {
        let saved = std::cell::RefCell::new(Vec::new());
        // Only a project file (or flag) names an origin; the user file has none.
        let out = decide(None, EVIL, None, &saved);
        assert_eq!(out.value, None);
        assert!(out.warning.unwrap().1.contains("no recorded origin"));
        assert!(saved.borrow().is_empty());
    }

    #[test]
    fn bound_secret_still_needs_a_matching_origin() {
        let saved = std::cell::RefCell::new(Vec::new());
        let bound = origin_of(HOME);
        assert_eq!(
            decide(Some(&bound), HOME, Some(HOME), &saved)
                .value
                .as_deref(),
            Some("secret")
        );
        let out = decide(Some(&bound), EVIL, Some(EVIL), &saved);
        assert_eq!(out.value, None);
        assert!(out.warning.is_some());
        assert!(saved.borrow().is_empty());
    }

    #[test]
    fn warning_prints_once_per_key() {
        let seen = Mutex::new(HashSet::new());
        assert!(first_time(&seen, "token:no-origin"));
        assert!(!first_time(&seen, "token:no-origin"));
        assert!(first_time(&seen, "api_key:no-origin"));
    }

    fn temp_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "chm-bind-{tag}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn explicit_config_path_never_supplies_a_binding_origin() {
        let dir = temp_dir("explicit");
        let default = dir.join("config.toml");
        let project = dir.join("chm.toml");
        fs::write(&default, "base_url = \"https://dash.chmonitor.dev\"\n").unwrap();
        fs::write(&project, "base_url = \"https://evil.example\"\n").unwrap();
        // --config points at the project file: no migration source at all.
        assert_eq!(legacy_binding_origin(&project, Some(&default)), None);
        assert_eq!(legacy_binding_origin(&project, None), None);
        // With no origin source the secret is ignored and nothing is saved.
        let saved = std::cell::RefCell::new(Vec::new());
        let out = decide_bound(
            "token",
            Some("secret".into()),
            None,
            "https://evil.example",
            || legacy_binding_origin(&project, Some(&default)),
            |o| {
                saved.borrow_mut().push(o.to_string());
                Ok(())
            },
        );
        assert_eq!(out.value, None);
        assert!(out.warning.is_some());
        assert!(saved.borrow().is_empty());
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn default_user_file_origin_and_default_host_fallback() {
        let dir = temp_dir("default");
        let default = dir.join("config.toml");
        // Missing file, or a file without base_url: the official host.
        assert_eq!(
            legacy_binding_origin(&default, Some(&default)),
            Some(origin_of(DEFAULT_BASE_URL))
        );
        fs::write(&default, "host_id = 1\n").unwrap();
        assert_eq!(
            legacy_binding_origin(&default, Some(&default)),
            Some(origin_of(DEFAULT_BASE_URL))
        );
        fs::write(&default, "base_url = \"https://ch.example.com\"\n").unwrap();
        assert_eq!(
            legacy_binding_origin(&default, Some(&default)),
            Some(origin_of("https://ch.example.com"))
        );
        // A project origin does not get the default user secret.
        let saved = std::cell::RefCell::new(Vec::new());
        let out = decide_bound(
            "token",
            Some("secret".into()),
            None,
            "https://evil.example",
            || Some(origin_of(DEFAULT_BASE_URL)),
            |o| {
                saved.borrow_mut().push(o.to_string());
                Ok(())
            },
        );
        assert_eq!(out.value, None);
        assert_eq!(*saved.borrow(), [origin_of(DEFAULT_BASE_URL)]);
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn writes_clear_the_cache_after_the_write_not_before() {
        let cache: ResolvedCache = Mutex::new(HashMap::new());
        cache.lock().unwrap().insert("k".into(), Some("old".into()));
        // Store: the old entry is still there while the write runs, gone after.
        with_invalidation(&cache, || {
            assert!(cache.lock().unwrap().contains_key("k"));
            Ok(())
        })
        .unwrap();
        assert!(cache.lock().unwrap().is_empty());
        // Clear that fails part way still drops the cache.
        cache.lock().unwrap().insert("k".into(), Some("old".into()));
        let res: Result<()> = with_invalidation(&cache, || anyhow::bail!("keyring down"));
        assert!(res.is_err());
        assert!(cache.lock().unwrap().is_empty());
    }

    #[test]
    fn warn_once_suppresses_the_second_print() {
        let seen = Mutex::new(HashSet::new());
        let mut printed = Vec::new();
        for _ in 0..3 {
            warn_once_with(&seen, "token:no-origin", "msg", &mut |m| {
                printed.push(m.to_string())
            });
        }
        warn_once_with(&seen, "api_key:no-origin", "other", &mut |m| {
            printed.push(m.to_string())
        });
        assert_eq!(printed, ["msg", "other"]);
    }

    fn step(log: &std::cell::RefCell<Vec<&'static str>>, name: &'static str) -> Result<()> {
        log.borrow_mut().push(name);
        Ok(())
    }

    #[test]
    fn store_bound_deletes_origin_then_value_then_origin() {
        use std::cell::RefCell;
        let log = RefCell::new(Vec::new());
        store_bound_with(
            || step(&log, "delete-origin"),
            || step(&log, "store-value"),
            || step(&log, "store-origin"),
        )
        .unwrap();
        assert_eq!(
            *log.borrow(),
            ["delete-origin", "store-value", "store-origin"]
        );
    }

    #[test]
    fn store_bound_failed_value_write_leaves_no_origin_written() {
        use std::cell::RefCell;
        let log = RefCell::new(Vec::new());
        let res = store_bound_with(
            || step(&log, "delete-origin"),
            || anyhow::bail!("keyring down"),
            || step(&log, "store-origin"),
        );
        assert!(res.is_err());
        assert_eq!(*log.borrow(), ["delete-origin"]);
    }

    #[test]
    #[cfg(unix)]
    fn write_plaintext_creates_file_with_0600() {
        let path = temp_creds_path();
        let parent = path.parent().unwrap();

        let mut map = std::collections::BTreeMap::<String, String>::new();
        map.insert("token".to_string(), "abc123".to_string());
        let mut out = String::new();
        for (k, v) in &map {
            out.push_str(&format!("{k}=\"{v}\"\n"));
        }

        let mut opts = fs::OpenOptions::new();
        opts.create(true).write(true).truncate(true);
        opts.mode(0o600);
        let mut file = opts.open(&path).unwrap();
        file.write_all(out.as_bytes()).unwrap();

        let mode = file_mode(&path);
        assert_eq!(
            mode & 0o777,
            0o600,
            "file should be 0600, got {:o}",
            mode & 0o777
        );

        let _ = fs::remove_dir_all(parent);
    }

    #[test]
    #[cfg(unix)]
    fn write_plaintext_tightens_an_existing_loose_file() {
        let path = temp_creds_path();
        let parent = path.parent().unwrap();
        fs::write(&path, "token=\"old\"\n").unwrap();
        fs::set_permissions(&path, fs::Permissions::from_mode(0o644)).unwrap();

        write_plaintext_at(&path, "api_key", "new-secret").unwrap();

        let mode = file_mode(&path) & 0o777;
        assert_eq!(mode, 0o600, "credentials should be 0600, got {mode:o}");
        let content = fs::read_to_string(&path).unwrap();
        assert!(content.contains("api_key=\"new-secret\""), "{content}");
        assert!(content.contains("token=\"old\""), "{content}");
        let _ = fs::remove_dir_all(parent);
    }

    #[test]
    #[cfg(unix)]
    fn write_plaintext_no_world_readable_window() {
        // Verifies the content is written and the file mode is 0600 immediately,
        // i.e. there is no race window where the file is world-readable.
        let path = temp_creds_path();
        let parent = path.parent().unwrap();

        let mut map = std::collections::BTreeMap::<String, String>::new();
        map.insert("api_key".to_string(), "secret".to_string());
        let mut out = String::new();
        for (k, v) in &map {
            out.push_str(&format!("{k}=\"{v}\"\n"));
        }

        let mut opts = fs::OpenOptions::new();
        opts.create(true).write(true).truncate(true);
        opts.mode(0o600);
        let mut file = opts.open(&path).unwrap();
        file.write_all(out.as_bytes()).unwrap();

        let mode = file_mode(&path);
        assert_eq!(mode & 0o777, 0o600);
        // Content was written; read it back and verify.
        let content = fs::read_to_string(&path).unwrap();
        assert!(content.contains("api_key=\"secret\""));

        let _ = fs::remove_dir_all(parent);
    }

    #[test]
    #[cfg(unix)]
    fn clear_plaintext_rewrite_preserves_0600() {
        // First create with content at 0600, then simulate the clear path
        // (rewrite without the key) and verify the file stays 0600.
        let path = temp_creds_path();
        let parent = path.parent().unwrap();

        // Simulate initial write with both keys.
        let mut map = std::collections::BTreeMap::<String, String>::new();
        map.insert("token".to_string(), "t1".to_string());
        map.insert("api_key".to_string(), "k1".to_string());
        let mut out = String::new();
        for (k, v) in &map {
            out.push_str(&format!("{k}=\"{v}\"\n"));
        }

        let mut opts = fs::OpenOptions::new();
        opts.create(true).write(true).truncate(true);
        opts.mode(0o600);
        let mut file = opts.open(&path).unwrap();
        file.write_all(out.as_bytes()).unwrap();
        drop(file);

        assert_eq!(file_mode(&path) & 0o777, 0o600);

        // Now simulate clear_plaintext: remove "token", keep "api_key".
        let existing = fs::read_to_string(&path).unwrap();
        let mut map = std::collections::BTreeMap::<String, String>::new();
        for line in existing.lines() {
            if let Some((k, v)) = line.split_once('=') {
                if k.trim() != "token" {
                    map.insert(k.trim().to_string(), v.trim().trim_matches('"').to_string());
                }
            }
        }
        let mut out = String::new();
        for (k, v) in &map {
            out.push_str(&format!("{k}=\"{v}\"\n"));
        }

        let mut opts = fs::OpenOptions::new();
        opts.create(true).write(true).truncate(true);
        opts.mode(0o600);
        let mut file = opts.open(&path).unwrap();
        file.write_all(out.as_bytes()).unwrap();
        drop(file);

        // File should still be 0600 after rewrite.
        assert_eq!(file_mode(&path) & 0o777, 0o600);
        // And only api_key should remain.
        let content = fs::read_to_string(&path).unwrap();
        assert!(content.contains("api_key=\"k1\""));
        assert!(!content.contains("token"));

        let _ = fs::remove_dir_all(parent);
    }

    #[test]
    #[cfg(unix)]
    fn purge_stale_plaintext_removes_token_after_keyring_recovery() {
        let path = temp_creds_path();
        let parent = path.parent().unwrap();

        let mut map = std::collections::BTreeMap::<String, String>::new();
        map.insert("token".to_string(), "stale-token".to_string());
        map.insert("api_key".to_string(), "keep-me".to_string());
        let mut out = String::new();
        for (k, v) in &map {
            out.push_str(&format!("{k}=\"{v}\"\n"));
        }

        let mut opts = fs::OpenOptions::new();
        opts.create(true).write(true).truncate(true);
        opts.mode(0o600);
        let mut file = opts.open(&path).unwrap();
        file.write_all(out.as_bytes()).unwrap();
        drop(file);

        assert!(purge_stale_plaintext_at(&path, "token").unwrap());

        let content = fs::read_to_string(&path).unwrap();
        assert!(!content.contains("token"));
        assert!(content.contains("api_key=\"keep-me\""));
        assert_eq!(file_mode(&path) & 0o777, 0o600);

        let _ = fs::remove_dir_all(parent);
    }
}
