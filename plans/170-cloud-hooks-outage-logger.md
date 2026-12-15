# Plan 170: Fix the self-calling default logger in cloud-hooks outage state

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/cloud-hooks/src/outage.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`writeOutageState`'s default `logError` parameter calls itself instead of the module logger, because the real `import { logError, logInfo } from './log'` sits inside a block comment. If a caller omits the logger and the KV write throws, the default recurses forever (tail-call loop on JSC, stack overflow on V8) instead of logging, taking the cron tick down. It is latent today only because the single caller passes a logger.

## Current state

`apps/cloud-hooks/src/outage.ts:20-25` (the import is comment text):

```ts
/**
 * Minimal KV subset ... Declared locally
 * rather than imported so this module has NO dependency on probes.ts — probes
 * import { logError, logInfo } from './log'
 * imports this one, and a mutual import would be a cycle.
 */
```

`outage.ts:203-208`:

```ts
export async function writeOutageState(
  kv: KVLike | null | undefined,
  state: OutageState,
  logError: (message: string, meta?: unknown) => void = (m, meta) =>
    logError(m, meta)
): Promise<void> {
```

`apps/cloud-hooks/src/usage.ts:108-116` documents the same pitfall for a different file.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| cloud-hooks tests | `cd apps/cloud-hooks && bun test src/ --isolate` | pass |
| Typecheck | `cd apps/cloud-hooks && pnpm run type-check` | exit 0 |
| Lint | `pnpm exec biome check apps/cloud-hooks/src/outage.ts` | exit 0 |

## Scope

**In scope**:
- `apps/cloud-hooks/src/outage.ts`
- `apps/cloud-hooks/src/outage.test.ts` (create if absent; find with `rg --files apps/cloud-hooks/src | rg outage`)

**Out of scope**:
- `log.ts`, `probes.ts`, `usage.ts`.

## Git workflow

- Branch: `fix/cloud-hooks-outage-logger`
- Conventional commit, e.g. `fix(cloud-hooks): stop the default outage logger calling itself`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Make the import real

Add at the top of `outage.ts`, with the other imports:

```ts
import { logError, logInfo } from './log'
```

Remove those same words from the block comment (keep the comment's explanation
about avoiding a probes.ts cycle; reword it so it no longer contains an import
statement). If `logInfo` is unused after the import is real, import only
`logError` (do not add dead imports).

**Verify**: `rg -n "import .* from './log'" apps/cloud-hooks/src/outage.ts` → one match outside a comment; `pnpm exec biome check apps/cloud-hooks/src/outage.ts` → exit 0.

### Step 2: Rename the parameter

Change the signature to:

```ts
export async function writeOutageState(
  kv: KVLike | null | undefined,
  state: OutageState,
  onLogError: (message: string, meta?: unknown) => void = logError
): Promise<void> {
```

and update the catch body to call `onLogError(...)`. Check the only caller
(`probes.ts:276` per the audit; re-verify with
`rg -n 'writeOutageState' apps/cloud-hooks/src`) still compiles.

**Verify**: `cd apps/cloud-hooks && pnpm run type-check` → exit 0.

### Step 3: Regression test

Add a test: `writeOutageState` with a KV whose `put` throws and with NO logger
argument must resolve (never throw, never recurse) and emit one log line. Spy on
the logger module or assert on captured console output, matching the file's
existing test style. Then temporarily remove the import fix and confirm the test
fails (or hangs) before restoring it.

**Verify**: `cd apps/cloud-hooks && bun test src/ --isolate` → pass.

## Test plan

One regression test covering the no-logger + failing-KV path. Pattern: the
existing cloud-hooks store tests.

## Done criteria

- [ ] The default logger forwards to the module `logError`
- [ ] No self-referential default remains
- [ ] The regression test fails on the old code and passes on the new
- [ ] `bun test src/ --isolate` and type-check pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- Importing `./log` creates a real cycle with `probes.ts` (check imports; report it).
- The test framework cannot spy on the logger (report and assert on console instead).

## Maintenance notes

- The same shadowing pitfall is documented in `usage.ts`; keep parameter names
  distinct from imported function names.
