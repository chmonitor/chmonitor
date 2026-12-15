# Plan 180: Refresh apps/dashboard's lockfile after the package devDependency changes

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**: `git log --oneline -1 chore/package-typecheck-baseline`
> must start with `54aafe195`. Anything else is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plan 158 (PR #4495)
- **Category**: dx
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

PR #4495 adds `@types/node`/`@types/react` devDependencies to workspace packages. `apps/dashboard` is its own pnpm workspace that includes `../../packages/*`, so its committed `apps/dashboard/pnpm-lock.yaml` now disagrees with the package manifests. The `audit-query-configs` CI job runs `pnpm install --frozen-lockfile` in `apps/dashboard` and fails with
`1 dependencies were added: @types/node@^26.0.0`, blocking the PR.

This is the documented rule in AGENTS.md: a dependency change in a `packages/*` workspace package also needs `pnpm install --lockfile-only` in `apps/dashboard`.

## Current state

- The 158 executor installed in `apps/dashboard`, saw its lockfile change, and reverted it because `apps/dashboard` was out of the plan's scope. The revert is the cause of the red job.
- CI error (run 48485443557):
  `Install dashboard dependencies ... * 1 dependencies were added: @types/node@^26.0.0 ... ##[error]Process completed with exit code 1.`

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Refresh lockfile | `cd apps/dashboard && pnpm install --lockfile-only` | exit 0 |
| Frozen install | `cd apps/dashboard && pnpm install --frozen-lockfile` | exit 0 |
| Diff scope | `git diff --stat` | only `apps/dashboard/pnpm-lock.yaml` |

## Scope

**In scope**:
- `apps/dashboard/pnpm-lock.yaml`

**Out of scope**:
- Every package manifest, every other lockfile, and any source file.

## Git workflow

- Create `fix/dashboard-lockfile-after-types` from
  `chore/package-typecheck-baseline` (do not check out the PR branch itself).
- Conventional commit: `chore(dashboard): refresh lockfile for package type dependencies`
- No push, no PR.

## Steps

### Step 1: Refresh

`git checkout -b fix/dashboard-lockfile-after-types chore/package-typecheck-baseline`
then `cd apps/dashboard && pnpm install --lockfile-only`.

**Verify**: `git diff --stat` → only `apps/dashboard/pnpm-lock.yaml` changed.

### Step 2: Prove the frozen install

`cd apps/dashboard && pnpm install --frozen-lockfile` → exit 0.

**Verify**: exit 0, and `rg -n '@types/node' apps/dashboard/pnpm-lock.yaml | head -3` → entries present.

### Step 3: Commit

`git add apps/dashboard/pnpm-lock.yaml` and commit.

**Verify**: `git status --short` → clean; `git show --stat HEAD` → one file.

## Done criteria

- [ ] Only `apps/dashboard/pnpm-lock.yaml` changed
- [ ] Frozen install exits 0
- [ ] One commit on the new branch

## STOP conditions

- The refresh touches a dependency other than the ones added by PR #4495 (report the diff).
- `pnpm install --frozen-lockfile` still fails after the refresh (report the error).

## Maintenance notes

- Any future `packages/*` dependency change must refresh this lockfile in the same PR; the `audit-query-configs` job is the gate that catches it.
