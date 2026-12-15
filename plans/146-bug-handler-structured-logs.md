# Plan 146: Structured logging with a request id in apps/bug-handler

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/bug-handler/src/index.ts apps/bug-handler/src/index.test.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: dx
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`apps/bug-handler` is the email→GitHub-issue Worker. Every log line is a
`console.*` call with an interpolated string, so Workers Logs can only be
searched by substring, and there is no correlation id when tracing one inbound
email through parse → allowlist → issue creation. Sibling Workers already emit
NDJSON (`apps/cloud-hooks/src/log.ts`), and the shared logger exposes
`generateRequestId()` (`packages/logger/src/index.ts:186`).

## Current state

- `apps/bug-handler/src/index.ts` uses plain interpolation at `:46-48`
  (ignored recipient), `:60-62` (rejected sender), `:67-71` (missing repo),
  `:74-78` (missing token), `:87-89` (issue created), `:91-93` (API error),
  `:99` (unexpected error). Example (`:60-63`):
  ```ts
  console.warn(
    `[bug-handler] rejected envelope sender ${message.from} (subject: "${parsed.subject}") — not in allowedSenders list`
  )
  ```
- `apps/bug-handler` is its own pnpm workspace (`pnpm-workspace.yaml`,
  `pnpm-lock.yaml` present) with `"test": "bun test src/ --isolate"` and
  `"type-check": "tsc --noEmit"` in `package.json:6-12`.
- Existing tests: `src/index.test.ts`, `src/config.test.ts`,
  `src/github-issue.test.ts`, `src/parse-email.test.ts`.
- `apps/cloud-hooks/src/log.ts:1-16` is the in-repo NDJSON exemplar.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Tests | `cd apps/bug-handler && bun test src/ --isolate` | all pass |
| Typecheck | `cd apps/bug-handler && pnpm run type-check` | exit 0 |
| Lint | `pnpm exec biome check apps/bug-handler/src` | exit 0 |

## Scope

**In scope**:
- `apps/bug-handler/src/log.ts` (create)
- `apps/bug-handler/src/log.test.ts` (create)
- `apps/bug-handler/src/index.ts`
- `apps/bug-handler/src/index.test.ts` (only if it asserts on console output)

**Out of scope**:
- Adding `@chm/logger` as a dependency (this app is an isolated workspace; a
  local 20-line helper is deliberate).
- Changing control flow, error handling, or what data is logged.
- `wrangler.toml`, `config.ts`.

## Git workflow

- Branch: `chore/bug-handler-structured-logs`
- Conventional commit, e.g. `chore(bug-handler): emit NDJSON logs with a request id`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Add the log helper

Create `apps/bug-handler/src/log.ts`:

```ts
type Level = 'info' | 'warn' | 'error'

export interface Logger {
  info(event: string, fields?: Record<string, unknown>): void
  warn(event: string, fields?: Record<string, unknown>): void
  error(event: string, fields?: Record<string, unknown>): void
}

/** One JSON line per event, matching the NDJSON shape used by sibling Workers. */
export function createLogger(requestId: string): Logger {
  const emit = (level: Level, event: string, fields?: Record<string, unknown>) =>
    console[level](
      JSON.stringify({ level, event, requestId, ...fields })
    )
  return {
    info: (event, fields) => emit('info', event, fields),
    warn: (event, fields) => emit('warn', event, fields),
    error: (event, fields) => emit('error', event, fields),
  }
}
```

Do not add timestamps (Workers Logs stamps lines); do not log message bodies.

**Verify**: `pnpm exec biome check apps/bug-handler/src/log.ts` → exit 0.

### Step 2: Use it in the email handler

In `apps/bug-handler/src/index.ts`:
- At the start of the handler, `const log = createLogger(crypto.randomUUID())`.
- Replace each `console.*` with the matching `log.info/warn/error`, using a
  stable event name and fields:
  - `ignored_recipient` `{ to, expected }`
  - `rejected_sender` `{ sender, subject, reason: 'not_allowlisted' }`
  - `missing_config` `{ key: 'GITHUB_REPOSITORY' }` / `{ key: 'GITHUB_TOKEN' }`
  - `issue_created` `{ url }`
  - `github_api_error` `{ status, error }`
  - `unexpected_error` `{ error: err instanceof Error ? err.message : String(err) }`
- Keep the same control flow and return points. Keep the human-readable
  meaning in the event name.

**Verify**: `rg -n 'console\.' apps/bug-handler/src/index.ts` → no match; `cd apps/bug-handler && pnpm run type-check` → exit 0.

### Step 3: Update existing tests if they assert console output

Run `cd apps/bug-handler && bun test src/ --isolate`. If `index.test.ts` spies on
`console.log`/`warn`/`error` and matches substrings, update those assertions to
parse the JSON line and assert the `event` field (keep the same cases; do not
delete coverage).

**Verify**: all tests pass.

### Step 4: Add the helper test

Create `apps/bug-handler/src/log.test.ts` with bun:test:
- spy on `console.info` (and warn/error), call `createLogger('req-1').info('issue_created', { url: 'u' })`,
  and assert the argument parses as JSON with
  `{ level: 'info', event: 'issue_created', requestId: 'req-1', url: 'u' }`.
- assert exactly one line is emitted per call (no multiline strings).
- restore the spy afterwards (repo convention: `mock.restore()` or the
  original function).

**Verify**: `cd apps/bug-handler && bun test src/log.test.ts --isolate` → pass.

## Test plan

- New: `src/log.test.ts` (shape, request id, single line).
- Existing: `src/index.test.ts` (adapted only if it asserted console text).
- Red/green: the new test fails against a `console.log('...')` helper and passes
  after Step 1.

## Done criteria

- [ ] `cd apps/bug-handler && bun test src/ --isolate` passes
- [ ] `cd apps/bug-handler && pnpm run type-check` exits 0
- [ ] `rg -n 'console\.' apps/bug-handler/src/index.ts` → no match
- [ ] Every log line from the handler includes a `requestId`
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- `index.test.ts` asserts on exact interpolated strings in a way that would need
  deleting test cases (adapt them; if impossible, report).
- The handler creates multiple loggers per invocation (one request id per email
  is the point).
- The build requires a dependency this app's workspace does not have.

## Maintenance notes

- Keep event names stable; dashboards/log queries will filter on them.
- If this app joins the root workspace later, consider switching to
  `@chm/logger` instead of the local helper.
- Reviewer: confirm no new data is logged (same fields as before, now structured)
  and no `subject` content is added to new lines.
