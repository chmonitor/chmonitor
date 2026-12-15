# Plan 197: Restore mocks in the three red perf PRs

> **Executor instructions**: Follow this plan part by part. Each part is an
> independent branch created from an existing PR branch. Run every verification
> command and confirm the expected result. If a part's "STOP conditions" item
> occurs, record it and continue with the others. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git log --oneline -1 origin/perf/data-endpoint-row-cap` must be `d512a46b0`,
> `origin/perf/session-resolve-cache` `6fcde5844`,
> `origin/perf/batch-roundtrip-loops` `27ffef0e6`.
> Anything else is a STOP condition for that part.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: PRs #4501, #4502, #4506
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

All three PRs fail the required `unit-tests` job only on
`tests/repo/mock-module-restore.test.ts`: new test files call `mock.module(`
without an `afterAll`/`afterEach` that calls `mock.restore()`. An unrestored
mock breaks later files in the same Bun worker.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Contract test | `bun test tests/repo/mock-module-restore.test.ts` | 6 pass |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

In each part, only the offending test files named by the contract test's
assertion message. Never edit the scan module or the allowlist.

## Git workflow

For each part: `git fetch origin`, `git checkout -b <fix-branch> origin/<pr-branch>`,
fix, commit (`test(...): restore module mocks ...`). One commit per part. No
push, no PR.

## Steps

### Part A: #4501 (perf/data-endpoint-row-cap)

Branch `fix/row-cap-test-mocks` from `origin/perf/data-endpoint-row-cap`.
Run the contract test; in `apps/dashboard/src/routes/api/v1/data/__tests__/row-cap.test.ts`
add `afterAll(() => mock.restore())` (or `mock.restore()` in the existing
`afterEach`). Keep the file's own tests passing.

**Verify**: contract test 6 pass; `cd apps/dashboard && bun test src/routes/api/v1/data --isolate` → pass.

### Part B: #4502 (perf/session-resolve-cache)

Branch `fix/session-cache-test-mocks` from `origin/perf/session-resolve-cache`.
Same treatment for `apps/dashboard/src/lib/connection-sessions/resolve-cache.test.ts`
(and any other new file the contract test names).

**Verify**: contract test 6 pass; `bun test src/lib/connection-sessions --isolate` → pass.

### Part C: #4506 (perf/batch-roundtrip-loops)

Branch `fix/batch-loop-test-mocks` from `origin/perf/batch-roundtrip-loops`.
Same treatment for `merged-diff-hosts.pool.test.ts`, `export.test.ts`,
`agentstate-store.test.ts` (whichever the contract test names).

**Verify**: contract test 6 pass; `bun test src/lib/compare src/lib/conversation-store --isolate` → pass.

## Done criteria

- [ ] Contract test 6 pass on all three branches
- [ ] Each PR's own suites still pass
- [ ] Report: part → branch → commit SHA → results

## STOP conditions

- The contract test names a file outside the branch's own changes (report it).
- Adding `mock.restore()` breaks a test (report; do not weaken assertions).

## Maintenance notes

- Any new test file that calls `mock.module` must restore; the contract test is the gate.
