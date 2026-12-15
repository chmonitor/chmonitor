# Plan 186: Fix the five red follow-up PRs

> **Executor instructions**: Follow this plan part by part. Each part is an
> independent branch created from an existing PR branch. Run every verification
> command and confirm the expected result. If a "STOP conditions" item occurs in
> a part, stop that part and report; continue only if the next part is
> independent. The reviewer maintains `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git log --oneline -1 origin/feat/wait-for-host-list` must be
> `07eb09e0f`, `origin/feat/metric-log-page` `10d0e36b9`,
> `origin/worktree-agent-a37c659f53af9b3d3` `3914cb93b`,
> `origin/feat/past-reports-browser` `3fc122058`,
> `origin/fix/merged-diff-owner` `cd453d1a9`.
> Anything else is a STOP condition for that part.

## Status

- **Priority**: P1
- **Effort**: S-M
- **Risk**: LOW (one exception: part C's ClickHouse rename)
- **Depends on**: PRs #4474, #4477, #4479, #4485, #4498
- **Category**: dx
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Five PRs from Round 6 are red on required checks. Each is a small, precise defect.

## Parts

### Part A — #4474: exclude the migration test helper from the build

Branch: `fix/migrations-helper-exclude`, from `origin/worktree-agent-a37c659f53af9b3d3`.

Symptom (CI): `src/db/test-utils/apply-migrations.ts(1,26): error TS2307: Cannot find module 'bun:sqlite'`.
`apps/dashboard/tsconfig.json` already excludes `**/__tests__/**` and now `src/test-utils/**`; the new helper lives in `src/db/test-utils/`.

1. Add `"src/db/test-utils/**"` to the `exclude` array in `apps/dashboard/tsconfig.json`.
2. **Verify**: `cd apps/dashboard && pnpm run build` → exit 0.
3. Commit `fix(dashboard): keep the migration test helper out of the build`.

### Part B — #4477: type the route test's JSON body

Branch: `fix/past-reports-test-type`, from `origin/feat/past-reports-browser`.

Symptom (CI): `weekly-reports.test.ts(109,38): TS2769` — `await res.json()` is inferred as `undefined`-compatible, so `toEqual({ hostId, reports: [] })` has no matching overload.

1. At the assertion, parse once into a typed value:
   `const body = (await res.json()) as { hostId: number; reports: Array<Record<string, unknown>> }`
   and assert on `body`. Do not weaken the assertion.
2. **Verify**: `cd apps/dashboard && bun test src/routes/api/v1/insights/__tests__/weekly-reports.test.ts --isolate` → pass; `pnpm run type-check:test` → exit 0.
3. Commit `test(insights): type the weekly reports list response`.

### Part C — #4479: version the metric_log SQL for the 26.x column rename

Branch: `fix/metric-log-versioned-sql`, from `origin/feat/metric-log-page`.

Symptom (CI, ClickHouse 26.10.2.103): `Code: 47 ... Unknown expression identifier 'metric'. Maybe you meant: ['metrics']` for `config:metric-log`. On the versions in the audit matrix the column is `metric`; on 26.10 it appears to be `metrics`.

1. In `apps/dashboard/src/lib/query-config/system/metric-log.ts`, convert `sql` to the versioned array (chronological, latest matching wins):
   ```ts
   sql: [
     { since: '23.1', sql: `SELECT event_time, metric, value, formatReadableQuantity(value) AS readable_value FROM system.metric_log WHERE event_time >= now() - INTERVAL {last_hours:UInt64} HOUR ORDER BY event_time DESC LIMIT 500` },
     { since: '26.10', sql: `SELECT event_time, metrics AS metric, value, formatReadableQuantity(value) AS readable_value FROM system.metric_log WHERE event_time >= now() - INTERVAL {last_hours:UInt64} HOUR ORDER BY event_time DESC LIMIT 500` },
   ],
   ```
   Keep the same `columns`/`columnFormats` (the alias keeps the output name `metric`).
2. **Verify locally** (no ClickHouse is available): `cd apps/dashboard && bun test src/lib/query-config --isolate` → pass; `pnpm run build` → exit 0. The real proof is the PR's `audit-query-configs` matrix on 23.3 / 24.8 / 26.10.
3. Commit `fix(system): version the metric_log query for the 26.x column rename`.

**STOP** if the versioned SQL type is not `{ since, sql }[]` in `types/query-config.ts` (report the real shape).

### Part D — #4485: restore mocks in the host-list test

Branch: `fix/host-list-test-mocks`, from `origin/feat/wait-for-host-list`.

`apps/dashboard/src/lib/query/wait-for-host-list.test.tsx` calls `mock.module` (`:50`, `:60`) and has `afterAll`/`afterEach` (`:72`, `:76`) that do not call `mock.restore()`.

1. Add `mock.restore()` where the file restores its state (inside the existing `afterEach`, before env restore, matching `session-owner.test.ts`).
2. **Verify**: `bun test tests/repo/mock-module-restore.test.ts` → 6 pass; the file itself still passes.
3. Commit `test(query): restore module mocks in the host-list test`.

### Part E — #4498: restore mocks in the merged-diff owner test

Branch: `fix/merged-diff-test-mocks`, from `origin/fix/merged-diff-owner`.

`apps/dashboard/src/routes/api/v1/__tests__/schema-diff-session-owner.test.ts` mocks five modules (`:19-33`) and its `afterEach` (`:72`) does not call `mock.restore()`.

1. Add `mock.restore()` at the start of the `afterEach`.
2. **Verify**: `bun test tests/repo/mock-module-restore.test.ts` → 6 pass; the file itself still passes.
3. Commit `test(compare): restore module mocks in the diff owner test`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Contract test | `bun test tests/repo/mock-module-restore.test.ts` | 6 pass |
| Dashboard build | `cd apps/dashboard && pnpm run build` | exit 0 |
| Test typecheck | `cd apps/dashboard && pnpm run type-check:test` | exit 0 |
| Query config tests | `cd apps/dashboard && bun test src/lib/query-config --isolate` | pass |

## Scope

Only the files named in each part. Never edit the scan module, the allowlist, or production code beyond what a part names.

## Done criteria

- [ ] Five branches, one commit each, each with its verification green
- [ ] No file outside the parts' lists changed
- [ ] A report table: part → branch → commit SHA → verification result

## STOP conditions

- A part's base branch does not match the drift check.
- Part C's `since` array shape differs from the plan.
- A test fails after the fix for a reason unrelated to it (report, do not fix).

## Maintenance notes

- Parts D/E are the same contract as plans 179/184: any new test calling `mock.module` must restore.
- Part C's real proof is the version matrix; if `metrics` is wrong on 26.10, the CI output will name the column and the next fix is one line.
