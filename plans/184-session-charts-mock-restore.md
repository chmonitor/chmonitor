# Plan 184: Restore module mocks in the new session-owner route test

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**: `git log --oneline -1 origin/fix/session-owner-remaining-callers`
> must be `a2749b6be fix(security): bind session owner on charts and tables resolve paths`.
> Anything else is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plan 177 (PR #4496)
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

PR #4496's `unit-tests` job fails in `tests/repo/mock-module-restore.test.ts`:
`session-owner-charts-tables.test.ts` calls `mock.module` eight times and its
`afterEach` does not call `mock.restore()`. An unrestored module mock breaks
later files in the same Bun process, which is exactly what the contract test
exists to prevent.

## Current state

`apps/dashboard/src/routes/api/v1/browser-connections/__tests__/session-owner-charts-tables.test.ts`
(on the PR branch): `mock.module` at `:16,19,26,34,41,46,49,52`; `afterEach` at `:86`
(env restore only).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| File test | `cd apps/dashboard && bun test src/routes/api/v1/browser-connections/__tests__/session-owner-charts-tables.test.ts --isolate` | pass |
| Contract test | `bun test tests/repo/mock-module-restore.test.ts` | 6 pass |
| Lint | `pnpm exec biome check <file>` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/routes/api/v1/browser-connections/__tests__/session-owner-charts-tables.test.ts`

**Out of scope**:
- The scan module and the allowlist.

## Git workflow

- Create `fix/session-owner-charts-mock-restore` from
  `origin/fix/session-owner-remaining-callers`.
- Commit: `test(browser-connections): restore module mocks in the charts/tables session test`
- No push, no PR.

## Steps

### Step 1: Restore the mocks

In the `afterEach` (`:86`), call `mock.restore()` before restoring the env vars
(same pattern as the fixed `session-owner.test.ts`).

**Verify**: `rg -n 'mock\.restore' <file>` → one match inside `afterEach`.

### Step 2: Verify

- `cd apps/dashboard && bun test src/routes/api/v1/browser-connections/__tests__/session-owner-charts-tables.test.ts --isolate` → pass
- `bun test tests/repo/mock-module-restore.test.ts` → 6 pass
- `pnpm exec biome check <file>` → exit 0

### Step 3: Commit

**Verify**: `git status --short` clean after commit.

## Done criteria

- [ ] `mock.restore()` in `afterEach`
- [ ] File test, contract test and Biome all pass
- [ ] One file, one commit

## STOP conditions

- The route test fails after adding the restore (report; do not drop assertions).

## Maintenance notes

- Any test file that calls `mock.module` must restore in `afterAll`/`afterEach`; the contract test enforces it.
