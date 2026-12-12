# Plan 178: Remove the top-level await that broke shared-mocks consumers

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**: `git log --oneline -1 test/sql-builder-mock-leak`
> must be `f12de4f29 test(dashboard): complete sql-builder mocks and restore them`.
> Anything else is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none (supersedes the open PR #4464 branch)
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

PR #4464 fixed the cross-file `mock.module` leak but is red in CI: the required `unit-tests` and `dashboard` jobs fail with
`ReferenceError: Cannot access 'mockFetchData' before initialization` at
`apps/dashboard/src/lib/ai/agent/tools/__tests__/usage-tools.test.ts:22` and
`visualization-tools.test.ts:5`. The cause is a top-level `await` added to
`shared-mocks.ts`: consumers can evaluate before its exports initialize under CI's Bun 1.3.14 (the local Bun 1.4.4 does not reproduce it). Removing the TLA keeps the complete-mock fix.

## Current state

On branch `test/sql-builder-mock-leak`:

`apps/dashboard/src/lib/ai/agent/tools/__tests__/shared-mocks.ts`:
```ts
import { afterAll, mock } from 'bun:test'
import { mockSqlBuilder } from '@/test-utils/mock-sql-builder'
...
await mockSqlBuilder({
  validateSqlQuery: mock(() => {}),
})
afterAll(() => mock.restore())
```

`apps/dashboard/src/test-utils/mock-sql-builder.ts`:
```ts
import { mock } from 'bun:test'
type SqlBuilder = typeof import('@chm/sql-builder')
/** Replace @chm/sql-builder with the real module plus overrides. */
export async function mockSqlBuilder(overrides: Partial<SqlBuilder> = {}) {
  const real = await import('@chm/sql-builder')
  mock.module('@chm/sql-builder', () => ({ ...real, ...overrides }))
}
```

CI failure (PR #4464, run 48361916600): `ReferenceError: Cannot access 'mockFetchData' before initialization` in `usage-tools.test.ts` and `visualization-tools.test.ts`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Check out the PR branch | `git checkout test/sql-builder-mock-leak` | branch checked out (verify `git worktree list` shows it free first) |
| Tools tests | `cd apps/dashboard && bun test src/lib/ai/agent/tools --isolate` | pass |
| Full suite | `cd apps/dashboard && bun test src/ --parallel=4` | 0 fail, 0 errors |
| Typecheck | `cd apps/dashboard && pnpm run type-check` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/test-utils/mock-sql-builder.ts`
- The call sites that `await` it (find with `rg -n 'await mockSqlBuilder' apps/dashboard/src`, at least 9 files including `shared-mocks.ts`).

**Out of scope**:
- Test assertions and the afterAll restores.
- Any production code.

## Git workflow

- Create your own branch from the PR branch:
  `git checkout -b fix/shared-mocks-tdz test/sql-builder-mock-leak`, and commit
  there (do not check out `test/sql-builder-mock-leak` itself).
- Conventional commit, e.g. `fix(dashboard): make the sql-builder mock helper synchronous`
- Do NOT push or open a PR; the reviewer ships it.

## Steps

### Step 1: Make the helper synchronous

In `apps/dashboard/src/test-utils/mock-sql-builder.ts`:

```ts
import { mock } from 'bun:test'
import * as sqlBuilder from '@chm/sql-builder'

type SqlBuilder = typeof sqlBuilder

/** Replace @chm/sql-builder with the real module plus overrides. */
export function mockSqlBuilder(overrides: Partial<SqlBuilder> = {}) {
  mock.module('@chm/sql-builder', () => ({ ...sqlBuilder, ...overrides }))
}
```

The static import is evaluated normally; the factory spreads it lazily when the
mocked module is first imported, so there is no top-level await anywhere.

**Verify**: `rg -n 'await import|async function mockSqlBuilder' apps/dashboard/src/test-utils/mock-sql-builder.ts` → no match.

### Step 2: Drop the awaits at every call site

`rg -n 'await mockSqlBuilder' apps/dashboard/src` then remove `await` from each
(they become plain calls). Keep the surrounding code identical.

**Verify**: `rg -n 'await mockSqlBuilder' apps/dashboard/src` → no match;
`rg -c 'mockSqlBuilder\(' apps/dashboard/src | awk -F: '{s+=$2} END {print s}'` → same count as before minus none (every call remains).

### Step 3: Prove the suite

**Verify**:
- `cd apps/dashboard && bun test src/lib/ai/agent/tools --isolate` → all pass, including `usage-tools.test.ts` and `visualization-tools.test.ts`.
- `cd apps/dashboard && bun test src/ --parallel=4` twice → 0 fail, 0 errors, and `rg -c 'Unhandled error between tests'` → 0.
- `cd apps/dashboard && pnpm run type-check` → exit 0.

Note: local Bun is 1.4.4 and may not reproduce the CI TDZ; the final proof is the PR's CI run after the reviewer pushes. Report the local results honestly.

## Test plan

No new tests: the regression is the CI failure itself. The proof is the full suite plus the two previously-failing files.

## Done criteria

- [ ] No top-level await remains in the helper or its call sites
- [ ] Every previous call is preserved
- [ ] Full suite green twice locally, targeted tool tests green
- [ ] Typecheck exits 0

## STOP conditions

- `test/sql-builder-mock-leak` does not contain the expected commit.
- A static import of `@chm/sql-builder` in the helper creates an import cycle that breaks tests (report it).
- The full suite is red for a reason unrelated to this change (report, do not fix).

## Maintenance notes

- Never use top-level await in a module imported by many test files: it reorders evaluation in ways Bun versions disagree on.
