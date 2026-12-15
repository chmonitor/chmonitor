# Plan 179: Clear the mock-module restore contract on the two blocked branches

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git log --oneline -1 test/sql-builder-mock-leak` must start with
> `fc69eadd1`, and `git log --oneline -1 fix/session-token-owner` must start
> with `5a051bc6b`. Anything else is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW (tests and an allowlist only)
- **Depends on**: PR #4464 (test/sql-builder-mock-leak), PR #4471 (fix/session-token-owner)
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Both PRs are blocked by the required `unit-tests` check failing in
`tests/repo/mock-module-restore.test.ts`:
- #4464: "the allowlist only lists files that still need it" — after the mock migration, entries are stale.
- #4471: "no new test file mocks a module without restoring it" — a new test restores env but not module mocks.

The contract exists because an unrestored `mock.module` breaks later files in the same Bun process.

## Current state

- `tests/repo/mock-module-restore.test.ts:1-57`: offenders = dashboard test files calling `mock.module(` with no `afterAll`/`afterEach` that calls `mock.module(` or `mock.restore(`. The allowlist may only shrink.
- `tests/repo/mock-module-restore.allowlist.txt`: one path per line, `src/...` relative to `apps/dashboard`.
- On `fix/session-token-owner`,
  `apps/dashboard/src/routes/api/v1/browser-connections/__tests__/session-owner.test.ts`
  calls `mock.module` at `:16,:19,:25,:28`; its `afterEach` (`:67-73`) restores
  `process.env` only.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Contract test | `bun test tests/repo/mock-module-restore.test.ts` | 6 pass |
| Session test | `cd apps/dashboard && bun test src/routes/api/v1/browser-connections/__tests__/session-owner.test.ts --isolate` | pass |

## Scope

**In scope**:
- Part A: `tests/repo/mock-module-restore.allowlist.txt`
- Part B: `apps/dashboard/src/routes/api/v1/browser-connections/__tests__/session-owner.test.ts`

**Out of scope**:
- The scan module, the test logic, any production source.

## Git workflow

Two branches, one per part, created from the PR branches (never check out the PR branches themselves if another worktree holds them):
- Part A: `fix/mock-allowlist-prune` from `test/sql-builder-mock-leak`
- Part B: `fix/session-owner-mock-restore` from `fix/session-token-owner`

Conventional commits, no push, no PRs.

## Steps

### Part A

1. `git checkout -b fix/mock-allowlist-prune test/sql-builder-mock-leak`
2. Ensure deps: if `node_modules` is missing, `pnpm install` at the root (one at a time).
3. Run `bun test tests/repo/mock-module-restore.test.ts`. The stale assertion lists the exact entries to remove.
4. Remove exactly those lines from `tests/repo/mock-module-restore.allowlist.txt`. Never add a line.
5. Commit `test(repo): prune the mock allowlist after the dashboard mock migration`.

**Verify**: `bun test tests/repo/mock-module-restore.test.ts` → 6 pass; `git diff` touches only the allowlist.

### Part B

1. `git checkout -b fix/session-owner-mock-restore fix/session-token-owner`
2. In `session-owner.test.ts`, make the `afterEach` begin with `mock.restore()` before the env restore:
   ```ts
   afterEach(() => {
     mock.restore()
     for (const key of ENV_KEYS) { ... }
   })
   ```
3. Commit `test(browser-connections): restore module mocks in the session-owner suite`.

**Verify**:
- `cd apps/dashboard && bun test src/routes/api/v1/browser-connections/__tests__/session-owner.test.ts --isolate` → pass
- `bun test tests/repo/mock-module-restore.test.ts` → 6 pass
- `pnpm exec biome check <changed files>` → exit 0

## Test plan

No new tests: the repo contract test is the regression, and it must go from red to green on both branches.

## Done criteria

- [ ] Part A: contract test green on `fix/mock-allowlist-prune`, allowlist only shrunk
- [ ] Part B: contract test green on `fix/session-owner-mock-restore`, session test still passes
- [ ] Both branches committed, clean trees
- [ ] Report both commit SHAs

## STOP conditions

- The contract test lists an entry to remove that is outside the files plan 150 migrated (report it; do not guess).
- Adding `mock.restore()` breaks the session test (report; do not drop assertions).

## Maintenance notes

- Adding `mock.restore()` in `afterEach` also restores mocks registered by earlier files in the same worker; the suite was green with it locally, but CI is the final proof.
