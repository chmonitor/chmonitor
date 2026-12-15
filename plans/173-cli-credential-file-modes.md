# Plan 173: Restrict credential files in the Rust CLI to owner-only permissions

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- rust/ch-monitor-cli/src/config.rs rust/ch-monitor-cli/src/credentials.rs`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: security
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The CLI can store an API key/token in `config.toml`, but `save_user_config` writes it with the default umask. On a multi-user machine another local user can read it. The credentials file path already tries for 0600, but `OpenOptions::mode` only applies when the file is created; an existing file keeps its old mode.

## Current state

- `rust/ch-monitor-cli/src/config.rs:235-244`:
  ```rust
  pub fn save_user_config(path: &PathBuf, cfg: &FileConfig) -> Result<()> {
      if let Some(parent) = path.parent() { fs::create_dir_all(parent)... }
      let content = toml::to_string_pretty(cfg)...;
      fs::write(path, content)...
  }
  ```
- `rust/ch-monitor-cli/src/credentials.rs:98-149` uses `OpenOptions::new()...mode(0o600)`.
- `commands/config_cmd.rs:46-55` stores `api_key`/`token` via the config.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Rust tests | `cargo test --manifest-path rust/ch-monitor-cli/Cargo.toml` | pass |
| Clippy | `cargo clippy --manifest-path rust/ch-monitor-cli/Cargo.toml -- -D warnings` | exit 0 |

## Scope

**In scope**:
- `rust/ch-monitor-cli/src/config.rs`
- `rust/ch-monitor-cli/src/credentials.rs`
- Their `#[cfg(test)]` modules.

**Out of scope**:
- Keyring behavior, CLI flags, config schema.

## Git workflow

- Branch: `fix/cli-credential-file-modes`
- Conventional commit, e.g. `fix(cli): keep credential files owner-only`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Enforce 0600 after every write

Add a small unix-only helper in `config.rs`:

```rust
#[cfg(unix)]
fn restrict_to_owner(path: &std::path::Path) -> std::io::Result<()> {
    use std::os::unix::fs::PermissionsExt;
    std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o600))
}
#[cfg(not(unix))]
fn restrict_to_owner(_path: &std::path::Path) -> std::io::Result<()> { Ok(()) }
```

Call it after `fs::write` in `save_user_config`, and after opening/writing the credentials file in `credentials.rs` (so an existing loose file is tightened too). `set_permissions` changes existing files, unlike `OpenOptions::mode`.

**Verify**: `rg -n 'restrict_to_owner|set_permissions' rust/ch-monitor-cli/src/config.rs rust/ch-monitor-cli/src/credentials.rs` → both files call it on the write path.

### Step 2: Tests

Add `#[cfg(unix)]` tests using a temp dir: after `save_user_config` writes a file with a pre-set 0644 mode, `metadata().permissions().mode() & 0o777 == 0o600`; same for the credentials file. Find the temp-dir convention in the crate (`tempfile` dev-dep or `std::env::temp_dir`) and follow it.

**Verify**: `cargo test --manifest-path rust/ch-monitor-cli/Cargo.toml` → pass, including the new tests; `cargo clippy --manifest-path rust/ch-monitor-cli/Cargo.toml -- -D warnings` → exit 0.

## Test plan

Two unix-only tests (config + credentials) asserting the mode; they fail on the old code because the file keeps 0644.

## Done criteria

- [ ] Both writes end with 0600 on unix
- [ ] New tests fail on the old code and pass on the new
- [ ] `cargo test` and `cargo clippy -D warnings` pass
- [ ] `git status --short` lists only the two files

## STOP conditions

- The crate targets non-unix platforms in CI (check `.github/workflows/cli-rust-ci.yml`): keep the no-op helper and the `#[cfg(unix)]` tests.
- A test needs a new dev-dependency (report instead of adding one blindly).

## Maintenance notes

- Any future file holding a secret must go through `restrict_to_owner`; keyring remains preferred.
