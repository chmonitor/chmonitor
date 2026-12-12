# Plan 206: Restore mocks in the notification-limits panel test

> **Executor instructions**: Small, exact fix. Run every verification command and confirm the result. If a "STOP conditions" item occurs, stop and report.
>
> **Drift check (run first)**: `git log --oneline -1 origin/fix/notification-limits-input`
> must start with `8775acabc`. Otherwise STOP.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: PR #4507
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The required `unit-tests` job fails on `tests/repo/mock-module-restore.test.ts`: `apps/dashboard/src/components/health/notification-limits-panel.test.tsx` calls `mock.module(` without an `afterAll`/`afterEach` that calls `mock.restore()`. An unrestored mock breaks later files in the same Bun worker.

## Steps

1. `git fetch origin && git checkout -b fix/limits-panel-test-mocks origin/fix/notification-limits-input`
2. Run `bun test tests/repo/mock-module-restore.test.ts` to confirm the offender.
3. In `apps/dashboard/src/components/health/notification-limits-panel.test.tsx`, add `afterAll(() => mock.restore())` (or `mock.restore()` in the existing `afterEach`), importing `afterAll` if needed. Change nothing else.
4. Re-run the contract test and `cd apps/dashboard && bun test src/components/health --isolate -t 'notification limits'`; both must pass.
5. Commit `test(health): restore module mocks in the limits panel test`.

## Done criteria

- [ ] Contract test 6 pass
- [ ] Panel tests pass
- [ ] One file changed, one commit

## STOP conditions

- The offender is a different file (report it).
- Adding the restore breaks a test (report, do not weaken assertions).
