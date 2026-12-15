# Plan 188: Batch the Active Alerts snapshot queries

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result. If a "STOP conditions"
> item occurs, stop and report. The reviewer maintains `plans/README.md`; do not
> edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/health/current-findings.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW-MED (per-rule error isolation must survive)
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The Active Alerts panel polls `/api/v1/health/findings` every 30s. That route evaluates every alert rule against every host as a **separate serial ClickHouse query** (~42 built-in rules × N hosts, plus custom rules), while the cron sweep already batches scalar rules into one `UNION ALL` and evaluates hosts with bounded concurrency. On a multi-host cluster the panel costs minutes of wall time and hammers the monitored server.

## Current state

- `apps/dashboard/src/lib/health/current-findings.ts:108-135`:
  ```ts
  for (const config of configs) {
    ...
    for (const rule of rules) {
      ...
      const { value, affected } = await runRuleQuery(rule.sql, rule.valueKey, config.id, rule.clickhouseSettings, ...)
  ```
- `apps/dashboard/src/lib/alerting/builtin-rules.ts` registers ~42 rules carrying SQL.
- `apps/dashboard/src/routes/api/v1/health/findings.ts:23` serves it; `apps/dashboard/src/components/health/use-active-alerts.ts:10,54` polls every 30s.
- The sweep's batched path: `apps/dashboard/src/lib/health/sweep/run-host.ts:1-17` + `batch-kpi.ts`, with `HOST_SWEEP_CONCURRENCY = 3` (`server-sweep.ts:217`).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Findings tests | `cd apps/dashboard && bun test src/lib/health --isolate -t 'finding'` | pass |
| Health suite | `cd apps/dashboard && bun test src/lib/health --isolate` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/health/current-findings.ts`
- Its test file

**Out of scope**:
- `batch-kpi.ts` and the sweep pipeline (reuse, do not modify; if a change is needed, STOP).
- The route, the polling component, the rules.

## Git workflow

- Branch: `perf/active-alerts-batch`
- Conventional commit: `perf(health): batch the active alerts snapshot queries`
- No push, no PR.

## Steps

### Step 1: Characterize the current behavior

Read `current-findings.ts` fully and its tests. Write down: which rules are
scalar (one row/one value), which return affected sets, how `optional`/
`tableCheck` gating and per-rule error handling work.

**Verify**: an existing test pins error isolation; if none does, add one first:
one rule's query rejects while the others still report.

### Step 2: Batch per host

Inside the per-host loop, replace the serial per-rule awaits with the sweep's
batched path where it fits:
- Group applicable scalar rules per host and execute them through the existing
  `batch-kpi` helper (or a single `UNION ALL` built the same way) in one query.
- If the batch fails, fall back to per-rule execution for that host (the same
  fallback the sweep uses).
- Keep the optional/tableCheck gating and per-rule error isolation exactly.
- Evaluate hosts with the repo's bounded-concurrency helper (`mapWithPool`, or
  `HOST_SWEEP_CONCURRENCY` if that helper is sweep-local) instead of a serial loop.

**Verify**: a test with a mocked `runReadonly` counts calls: for 3 rules on 1
host, the batched path issues 1 query; when that query rejects, it issues 3
fallback queries and still returns the other rules' findings.

### Step 3: Regression

**Verify**: `cd apps/dashboard && bun test src/lib/health --isolate` → pass; `pnpm run build` → exit 0.

## Test plan

- New: batched-call count, fallback-on-batch-error, host concurrency bound, and the pre-existing gating tests.
- Keep every existing finding test green.

## Done criteria

- [ ] One batched query per host for scalar rules (with fallback)
- [ ] Hosts evaluated with bounded concurrency
- [ ] Gating and per-rule isolation preserved
- [ ] Health suite and build pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- `batch-kpi` cannot be imported from this module without a cycle (report the import chain).
- A rule depends on the exact per-rule execution order.
- The snapshot result shape would change.

## Maintenance notes

- The route stays `no-store`; this plan reduces the work per poll, it does not add caching.
- A later plan can add a short server-side cache if polling remains heavy.
