# Plan 208: Extend fakehouse fixture history to three years

> **Executor instructions**: This plan targets a DIFFERENT repo: `/home/duyet/project/fakehouse`. Do NOT edit anything under `/home/duyet/project/chmonitor`. Run every verification command and confirm the expected result. If a "STOP conditions" item occurs, stop and report.
>
> **Drift check (run first)**: `git -C /home/duyet/project/fakehouse log --oneline -3`
> Record the tip; if the tree is dirty, STOP.

## Status

- **Priority**: P2
- **Effort**: S-M
- **Risk**: LOW
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The demo dashboard offers long presets (12M and beyond). Fixtures that only span days make those views empty. Extending the generated history to three years lets every preset render while keeping the mock deterministic and bounded.

## Current state

- Repo: `/home/duyet/project/fakehouse` (its own git repo, `main`).
- Fixtures live under `src/data/` (and cluster state in `src/cluster.ts`); time offsets are computed relative to `Date.now()`.
- README documents the fidelity contract; tests under `test/`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Tests | `cd /home/duyet/project/fakehouse && bun test --isolate` (adjust to its script) | pass |
| Typecheck | `cd /home/duyet/project/fakehouse && bun run typecheck` or `pnpm exec tsc --noEmit` | exit 0 |
| Probe | `cd /home/duyet/project/fakehouse && bun run dev` + curl, or the test harness | rows for a 3-year window |

## Scope

**In scope**: `/home/duyet/project/fakehouse/src/data/**`, time helpers, and tests that pin the range.

**Out of scope**: the chmonitor repo, the deployed worker's URL, the corpus.

## Git workflow

- In the fakehouse repo: branch `feat/three-year-history`, conventional commit.
- No push (the reviewer pushes).

## Steps

### Step 1: Find the time window

`rg -n 'Date\.now|hours?|days?|HOUR|DAY' /home/duyet/project/fakehouse/src | head -30` and read the data generators.

**Verify**: you can name the constant(s) that bound history.

### Step 2: Extend to 3 years

- Spread rows across 36 months, keeping the newest rows dense enough for 24h views (e.g. a per-table row count that grows with the window but stays bounded, 50-500).
- Keep determinism (fixed seed, no `Math.random` without a seed) and the per-instance differences.
- `system.query_log`, `metric_log`-family, `parts`, `merges`, `query`-related tables should all cover the window; tables whose real retention is short (e.g. `processes` is a snapshot) stay as they are.
- Do not change column names or types.

**Verify**: a test asserting the oldest generated row is at least 35 months old and the newest within the last minute, per extended table.

### Step 3: Update pinned tests

Fix any test that asserted the old range.

**Verify**: `bun test --isolate` → pass; typecheck → exit 0.

### Step 4: Probe

If the harness can start locally, query `SELECT min(event_time), max(event_time) FROM system.query_log` and confirm a 3-year span; otherwise assert it in the test from Step 2 and say the live probe was not run.

## Done criteria

- [ ] History spans ≥ 3 years on query/log-style tables
- [ ] Deterministic, bounded row counts
- [ ] Tests and typecheck pass in the fakehouse repo
- [ ] Only fakehouse files changed (the chmonitor checkout is untouched)

## STOP conditions

- The repo is dirty or on a different branch than expected (report).
- The generators are deliberately day-bounded for a documented reason (report it).

## Maintenance notes

- Keep one time-window constant so future range changes are one edit.
