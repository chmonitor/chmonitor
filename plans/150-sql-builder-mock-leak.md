# Plan 150: Stop partial `@chm/sql-builder` mocks from breaking other test files

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S-M
- **Risk**: LOW (test-only)
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`bun test src/ --parallel=4` is red on a clean `main` checkout: 11903 pass,
3 fail, 3 errors. The errors read
`SyntaxError: export 'getAllSqlStrings' not found in '@chm/sql-builder'`, and
the JUnit reporter records `failures="0"` because unhandled errors between
tests are not counted as test failures. That red pre-push hook blocks every
push, and the errors hide a real linking problem. `agent-conversation.test.ts`
even fails when run alone.

## Current state

Seven files replace `@chm/sql-builder` with a partial factory, e.g.:

- `apps/dashboard/src/routes/api/v1/explain.test.ts:63-66`
  ```ts
  mock.module('@chm/sql-builder', () => ({
    validateSqlQuery: () => undefined,
    stripTrailingFormat: (q: string) => q,
  }))
  ```
- `apps/dashboard/src/routes/api/v1/explorer/__tests__/query.cloud-demo-host-guard.test.ts:55-57`
- `apps/dashboard/src/lib/ai/advisor/__tests__/analyze-query.test.ts:185-189`
- `apps/dashboard/src/lib/ai/advisor/__tests__/table-schema-batch.test.ts:6-8`
- `apps/dashboard/src/lib/ai/agent/__tests__/agent-conversation.test.ts:196-200`
- `apps/dashboard/src/lib/ai/agent/__tests__/agent-stream-response.test.ts:28-32`
- `apps/dashboard/src/lib/ai/agent/__tests__/scenarios.test.ts:50-54`

Run `rg -n "mock\.module\(\s*['\"]@chm/sql-builder" apps/dashboard/src` yourself;
treat any file not in this list as in scope too.

Why it breaks: Bun's `mock.module` is process-global and the factory **replaces
the whole module**. Later files in the same worker import
`getAllSqlStrings` through `@chm/clickhouse-client`'s `table-validator.ts:10`,
which the partial mock does not provide. Proof:

- `bun test src/routes/api/v1/health/webhook.test.ts` alone → 11 pass.
- `bun test src/routes/api/v1/explain.test.ts` alone → 11 pass.
- `bun test src/lib/ai/agent/__tests__/agent-conversation.test.ts` alone →
  1 fail, 1 error (same SyntaxError).
- The full `bun test src/ --parallel=4` → 3 fail, 3 errors.

Conventions: tests are co-located `*.test.ts` under `src/`; bun:test is the
runner (`apps/dashboard/package.json:28`).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Full suite | `cd apps/dashboard && bun test src/ --parallel=4` | 0 fail, 0 errors |
| Error count | `cd apps/dashboard && bun test src/ --parallel=4 2>&1 \| rg -c 'Unhandled error between tests'` | `0` (rg exits 1 when 0 matches) |
| Single file | `cd apps/dashboard && bun test <file>` | all pass |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- The seven test files above (plus any other file matching the `rg`).
- `apps/dashboard/src/test-utils/mock-sql-builder.ts` (create; if
  `src/test-utils/` does not exist, create the directory).

**Out of scope**:
- `packages/sql-builder/**` (its own validator-suite issue is a separate plan).
- Any production source file.
- Changing test assertions or deleting test cases.

## Git workflow

- Branch: `test/sql-builder-mock-leak`
- Conventional commit, e.g. `test(dashboard): complete sql-builder mocks and restore them`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Add one shared helper

Create `apps/dashboard/src/test-utils/mock-sql-builder.ts`:

```ts
import { mock } from 'bun:test'

type SqlBuilder = typeof import('@chm/sql-builder')

/** Replace @chm/sql-builder with the real module plus overrides. */
export async function mockSqlBuilder(overrides: Partial<SqlBuilder> = {}) {
  const real = await import('@chm/sql-builder')
  mock.module('@chm/sql-builder', () => ({ ...real, ...overrides }))
}
```

Every mocking file calls this **at top level with await** (ESM top-level await
is supported) or inside `beforeAll` with `await`, and adds:

```ts
afterAll(() => mock.restore())
```

(If `mock.restore` is unavailable in this Bun version, verify with
`bun -e "import {mock} from 'bun:test'; console.log(typeof mock.restore)"` and
STOP if it is not a function.)

**Verify**: `pnpm exec biome check apps/dashboard/src/test-utils/mock-sql-builder.ts` → exit 0.

### Step 2: Migrate each mocking file

For each file, keep the same behavior the test intended:
- Delete the `mock.module('@chm/sql-builder', () => ({...}))` block.
- `await mockSqlBuilder({ validateSqlQuery: <same fn>, /* other overrides */ })`.
- Import the helper: `import { mockSqlBuilder } from '<relative path>/test-utils/mock-sql-builder'`.
- Keep the file's other mocks untouched.
- Add `afterAll(() => mock.restore())` if the file does not already restore.

Special case `agent-conversation.test.ts`: it fails alone, so after the helper
migration it must pass when run alone.

**Verify**: `rg -n "mock\.module\(\s*['\"]@chm/sql-builder" apps/dashboard/src` → no match.

### Step 3: Prove the suite is clean, repeatedly

**Verify** (run the full suite twice; order-dependent leaks are the point):

- `cd apps/dashboard && bun test src/ --parallel=4` → 0 fail, 0 errors.
- Repeat the same command → same result.
- `cd apps/dashboard && bun test src/ --parallel=4 2>&1 | rg -c 'Unhandled error between tests'` → no output (rg exits 1 on 0 matches).
- `cd apps/dashboard && bun test src/lib/ai/agent/__tests__/agent-conversation.test.ts` → all pass.

### Step 4: Lint

**Verify**: `pnpm exec biome check` on every changed file → exit 0.

## Test plan

This plan fixes the test harness rather than adding tests. The red/green proof
above is the test: the same commands fail before and pass after. Do not weaken
or delete any assertion; if a test genuinely depends on the partial module
shape, report it instead of changing expectations.

## Done criteria

- [ ] No `mock.module('@chm/sql-builder'` with a partial factory remains
- [ ] Every migrated file restores mocks (`mock.restore()` in `afterAll`)
- [ ] `bun test src/ --parallel=4` exits 0 with 0 fail and 0 errors, twice in a row
- [ ] `agent-conversation.test.ts` passes alone
- [ ] `pnpm exec biome check` on changed files exits 0
- [ ] `git status --short` lists only in-scope test files and the helper

## STOP conditions

- `mock.restore` is not available.
- Spreading the real module causes a circular-import deadlock in a specific file (report the file and its import chain).
- A test's assertions depend on the mocked module *lacking* an export (that is a design smell; report it).
- The suite still shows an unrelated failure after the migration (do not fix unrelated tests).

## Maintenance notes

- Any new test that mocks a shared workspace package must use this helper
  pattern and restore afterwards.
- Reviewer: confirm no test case was removed and no assertion weakened; the
  diff should be mechanical (mock setup only).
