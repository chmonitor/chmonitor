# Plan 183: Refresh apps/telemetry's lockfile after the package devDependency changes

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**: `git log --oneline -1 origin/chore/package-typecheck-baseline`
> must show the plan-180 commit (`chore(dashboard): refresh lockfile ...`).
> Anything else is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans 158/180 (PR #4495)
- **Category**: dx
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

PR #4495 adds type devDependencies to workspace packages. `apps/telemetry` is the OTHER isolated pnpm workspace that includes `../../packages/*` (with `apps/dashboard`), so its committed lockfile is now stale too and the `dashboard` CI job fails at `Install telemetry dependencies` (`pnpm install --frozen-lockfile`, exit 1). Plan 180 fixed only the dashboard lockfile.

## Current state

- `apps/telemetry/pnpm-workspace.yaml` lists `../../packages/*`.
- `rg -l 'packages/\*' apps/*/pnpm-workspace.yaml` → `apps/dashboard/pnpm-workspace.yaml`, `apps/telemetry/pnpm-workspace.yaml`.
- CI error on PR #4495 (run 48493268190): `Install telemetry dependencies ... ##[error]Process completed with exit code 1.`

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Refresh | `cd apps/telemetry && pnpm install --lockfile-only` | exit 0 |
| Frozen install | `cd apps/telemetry && pnpm install --frozen-lockfile` | exit 0 |
| Scope check | `git diff --stat` | only `apps/telemetry/pnpm-lock.yaml` |

## Scope

**In scope**:
- `apps/telemetry/pnpm-lock.yaml`

**Out of scope**:
- Every manifest, every other lockfile, any source file.

## Git workflow

- Create `fix/telemetry-lockfile-after-types` from
  `origin/chore/package-typecheck-baseline`.
- Commit: `chore(telemetry): refresh lockfile for package type dependencies`
- No push, no PR.

## Steps

### Step 1: Refresh

`git fetch origin`, `git checkout -b fix/telemetry-lockfile-after-types origin/chore/package-typecheck-baseline`,
then `cd apps/telemetry && pnpm install --lockfile-only`.

**Verify**: `git diff --stat` → only `apps/telemetry/pnpm-lock.yaml`.

### Step 2: Prove the frozen install

`cd apps/telemetry && pnpm install --frozen-lockfile` → exit 0.

### Step 3: Commit

**Verify**: `git status --short` clean after commit; `git show --stat HEAD` → one file.

## Done criteria

- [ ] Only `apps/telemetry/pnpm-lock.yaml` changed
- [ ] Frozen install exits 0
- [ ] One commit

## STOP conditions

- The refresh changes a resolved package version (not just the added type deps and peer normalization) — report the diff.
- Frozen install still fails (report the error).

## Maintenance notes

- Both isolated workspaces that link `packages/*` must refresh their lockfiles in any PR that changes a package manifest.
