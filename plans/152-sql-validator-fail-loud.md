# Plan 152: Make the SQL-validator suite fail loudly when it has been mocked

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- packages/sql-builder/src/__tests__/sql-validator.test.ts`
> A mismatch against the excerpt below is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`validateSqlQuery` is the read-only SQL gate for the agent, MCP, explorer and
API paths (`docs/knowledge/sql-validator-threat-model.md`). Its own test suite
detects when a global `mock.module` has replaced it and then **silently skips
every validation test** with only a `console.warn`. If a mock ever leaks into
this run, the security tests vanish while the suite stays green.

## Current state

`packages/sql-builder/src/__tests__/sql-validator.test.ts:12-26`:

```ts
// Detect if validateSqlQuery has been globally mocked (e.g., by MCP tool tests)
const actuallyMocked = (() => {
  try {
    validateSqlQuery('DROP TABLE users')
    return true
  } catch {
    return false
  }
})()

if (actuallyMocked) {
  console.warn(
    'Warning: validateSqlQuery appears to be mocked - skipping validation tests'
  )
}
```

and `:507`:

```ts
describe.skipIf(actuallyMocked)('validateSqlQuery', () => {
```

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Run the suite | `bun test packages/sql-builder/src/__tests__/sql-validator.test.ts --isolate` | all pass, no skip |
| Lint | `pnpm exec biome check packages/sql-builder/src/__tests__/sql-validator.test.ts` | exit 0 |

## Scope

**In scope**:
- `packages/sql-builder/src/__tests__/sql-validator.test.ts`

**Out of scope**:
- Any mock in `apps/dashboard` (that leak is plan 150).
- The validator implementation itself.

## Git workflow

- Branch: `test/validator-fail-loud`
- Conventional commit, e.g. `test(sql-builder): fail instead of skipping when the validator is mocked`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Replace the silent skip with a hard failure

Replace the block at `:12-26` with:

```ts
// A global mock.module of @chm/sql-builder would hide every validation test.
// Fail loudly instead of skipping: a mocked security gate must never look green.
const actuallyMocked = (() => {
  try {
    validateSqlQuery('DROP TABLE users')
    return true
  } catch {
    return false
  }
})()

if (actuallyMocked) {
  throw new Error(
    'validateSqlQuery is globally mocked - the SQL-validator security tests cannot run. Fix the leaking mock (see plans/150-sql-builder-mock-leak.md).'
  )
}
```

Then change `:507` from `describe.skipIf(actuallyMocked)(...)` to
`describe(...)`.

**Verify**: `rg -n 'skipIf|console\.warn' packages/sql-builder/src/__tests__/sql-validator.test.ts` → no match; `bun test packages/sql-builder/src/__tests__/sql-validator.test.ts --isolate` → all pass, 0 skipped.

### Step 2: Prove it fails when mocked

Temporarily prepend to the top of the file (after imports):

```ts
import { mock } from 'bun:test'
mock.module('@chm/sql-builder', () => ({ validateSqlQuery: () => undefined }))
```

Run the suite: it must fail with the new error message. Then remove the
temporary lines and re-run to green.

**Verify**: red run shows the new message; green run after removal.

## Test plan

This is a test-infrastructure hardening; the red/green proof in Step 2 is the
test. No assertions are removed: the whole `validateSqlQuery` describe block
now always runs.

## Done criteria

- [ ] No `skipIf`/`console.warn` fallback remains in the file
- [ ] The suite runs with 0 skipped and all pass
- [ ] The Step 2 red/green proof was observed
- [ ] `pnpm exec biome check` on the file exits 0
- [ ] `git status --short` lists only that file

## STOP conditions

- The suite is already mocked in a legitimate way (e.g. another test in the same
  isolate run mocks it and restoring is impossible). Report instead.
- Removing the skip exposes real failing tests: report them; do not delete tests.

## Maintenance notes

- When plan 150 lands, this failure mode should never trigger; the message points there.
- Reviewer: confirm no test case was deleted.
