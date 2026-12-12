# Plan 190: Batch the alert-suggestion metric probes

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result. If a "STOP conditions"
> item occurs, stop and report. The reviewer maintains `plans/README.md`; do not
> edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/health/alert-suggestions-compute.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S-M
- **Risk**: LOW
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Opening the alert-suggestion panel runs up to 10 serial ClickHouse probes per host (one per catalog metric) plus table/cluster probes, with hosts processed one at a time. Latency and load scale linearly with host count, on a panel that is best-effort by nature.

## Current state

- `apps/dashboard/src/lib/health/alert-suggestions-compute.ts:125-133`: `for (...) await runReadonly(...)` over `METRIC_CATALOG`.
- `:228-250`: hosts processed serially.
- 60s per-owner memo at `:41`, `:219` is the only cache.
- `METRIC_CATALOG` (10 metrics) in `rule-builder-schema.ts:63`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Tests | `cd apps/dashboard && bun test src/lib/health --isolate -t 'suggest'` | pass |
| Health suite | `cd apps/dashboard && bun test src/lib/health --isolate` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/health/alert-suggestions-compute.ts`
- Its test file

**Out of scope**: `rule-builder-schema.ts`, the memo/cache policy, the UI.

## Git workflow

- Branch: `perf/alert-suggestions-batch`
- Conventional commit: `perf(health): batch the alert suggestion metric probes`
- No push, no PR.

## Steps

### Step 1: Batch the metric probes

Build one `UNION ALL` query for the catalog probes (each SELECT returns a
constant label plus its scalar), or run them with the repo's bounded-concurrency
helper if a single statement is impractical. On a batch error, fall back to the
current per-metric path for that host (probes are best-effort).

**Verify**: a test with a mocked `runReadonly` counts calls: 1 per host when the batch succeeds; 10 when it rejects (fallback); suggestions still computed from whichever probes returned.

### Step 2: Parallelize hosts

Evaluate hosts with bounded concurrency (the repo's `mapWithPool` or an equivalent, max 3) instead of the serial loop, preserving output order.

**Verify**: a test with 3 hosts asserts max in-flight > 1 and the result order matches host order.

### Step 3: Regression

**Verify**: `cd apps/dashboard && bun test src/lib/health --isolate` → pass; `pnpm run build` → exit 0.

## Test plan

Batched call count, fallback on error, host concurrency + order, and the existing suggestion tests.

## Done criteria

- [ ] 1 batched probe per host (with fallback)
- [ ] Hosts evaluated concurrently, output order preserved
- [ ] Health suite and build pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- The catalog probes target different databases/settings in a way a union cannot carry (report the differences).
- Order of suggestions is derived from probe execution order (report).

## Maintenance notes

- Keep a per-metric fallback; a flaky metric must never zero the whole panel.
