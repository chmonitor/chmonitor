# Plan 191: Cap result rows on the generic data endpoint

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result. If a "STOP conditions"
> item occurs, stop and report. The reviewer maintains `plans/README.md`; do not
> edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/routes/api/v1/data.ts apps/dashboard/src/lib/api/query-executor.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S-M
- **Risk**: LOW-MED (external consumers may rely on full results)
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Plan 73 added a result-row cap to table pages, but `/api/v1/data` (the generic allowlisted-SQL endpoint used by the dashboard builder) bypasses it: no `max_result_rows`, no overflow mode, no truncation metadata. Stored dashboard SQL can return unbounded rows and the Worker serializes and ships the whole result. On a large or damaged cluster that is the exact payload blowup plan 73 fixed elsewhere.

## Current state

- `apps/dashboard/src/routes/api/v1/data.ts:250-259` (GET) and `:511-521` (POST)
  call `fetchData` with `clickhouse_settings: { readonly: ... }` only.
- `apps/dashboard/src/lib/api/query-executor.ts:189-203`: the capped path used by
  table pages (`max_result_rows`, `result_overflow_mode`, truncation metadata).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Route tests | `cd apps/dashboard && bun test src/routes/api/v1/data --isolate` | pass |
| Executor tests | `cd apps/dashboard && bun test src/lib/api --isolate -t 'query-executor'` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/routes/api/v1/data.ts`
- Its test file

**Out of scope**: `query-executor.ts`, the stored dashboard SQL, the UI.

## Git workflow

- Branch: `perf/data-endpoint-row-cap`
- Conventional commit: `perf(api): cap the generic data endpoint result rows`
- No push, no PR.

## Steps

### Step 1: Measure what the stored queries ask for

Read the dashboard-builder stored SQL (`rg -n 'LIMIT' apps/dashboard/src/lib/dashboard-storage apps/dashboard/src/lib/query-config -g '*.ts' | head -20`) to see whether they already bound rows. Record the result in your report; it decides the default cap.

### Step 2: Apply the cap

Mirror `executeTableConfig`'s settings on both GET and POST:
- `max_result_rows: <cap>` and `result_overflow_mode: 'break'` (or the same values the executor uses),
- include the truncation flag/metadata in the response when rows were cut,
- make the cap env-tunable with the same env var the executor uses (find it: `rg -n 'max_result_rows|MAX_RESULT' apps/dashboard/src/lib/api/query-executor.ts apps/dashboard/src/lib/config`).

Do not change the response shape beyond adding the truncation metadata the table path already uses.

**Verify**: route tests assert the settings are passed to `fetchData` and that a mocked oversized result reports truncation; the existing data-route tests pass.

### Step 3: Regression

**Verify**: `cd apps/dashboard && bun test src/routes/api/v1/data --isolate` → pass; `pnpm run build` → exit 0.

## Test plan

- New: settings passed (GET + POST), truncation reported, cap env override.
- Existing data-route tests unchanged.

## Done criteria

- [ ] Both handlers pass the row cap and overflow mode
- [ ] Truncation is visible in the response
- [ ] Targeted tests and build pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- External API consumers are documented as requiring unbounded results (`rg -n 'api/v1/data' docs/`): report the contract before changing it.
- The executor's cap is not env-configurable (report its actual source).

## Maintenance notes

- Keep the cap consistent with the table path; one env var should control both.
- Reviewer: confirm the truncation metadata matches the table path's shape.
