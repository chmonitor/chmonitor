# Plan 172: Advance the issue-announcement cursor only past delivered issues

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/cloud-hooks/src/issues.ts apps/cloud-hooks/src/issues.test.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The issue watcher advances its KV cursor to the newest issue in the batch even when Telegram delivery failed. `Notifier.notify` never throws on failure; it logs and returns `false`. One outage, throttle, or unset bot token therefore permanently drops those announcements: they are never retried. The code's own comment says the cursor advances only past what was announced.

## Current state

`apps/cloud-hooks/src/issues.ts:301-316`:

```ts
// Oldest-first up to the cap; the cursor advances only past what we announce.
const batch = fresh.slice(0, cap)
const notified: number[] = []
for (const issue of batch) {
  await deps.notify(ISSUE_NOTIFY_KIND, formatIssue(issue, deps.repo))
  notified.push(issue.number)
}

const newest = batch[batch.length - 1]?.created_at
if (newest) {
  try {
    await deps.kv.put(ISSUE_CURSOR_KEY, newest)
  } catch (err) {
    logError('[cloud-hooks] issue cursor write failed', err)
  }
}
```

`apps/cloud-hooks/src/telegram.ts:11` documents: "A Telegram failure NEVER throws: `notify` catches, logs, and returns false". `Notifier.notify` is `Promise<boolean>` (`telegram.ts:119`).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Issue tests | `cd apps/cloud-hooks && bun test src/issues.test.ts --isolate` | pass |
| Typecheck | `cd apps/cloud-hooks && pnpm run type-check` | exit 0 |
| Lint | `pnpm exec biome check apps/cloud-hooks/src/issues.ts` | exit 0 |

## Scope

**In scope**:
- `apps/cloud-hooks/src/issues.ts`
- `apps/cloud-hooks/src/issues.test.ts`

**Out of scope**:
- `telegram.ts` (its never-throw contract is correct).

## Git workflow

- Branch: `fix/issue-cursor-delivered`
- Conventional commit, e.g. `fix(cloud-hooks): advance the issue cursor only past sent announcements`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Stop at the first failed delivery

```ts
const notified: number[] = []
let newestAnnounced: string | undefined
for (const issue of batch) {
  const sent = await deps.notify(ISSUE_NOTIFY_KIND, formatIssue(issue, deps.repo))
  if (!sent) break
  notified.push(issue.number)
  newestAnnounced = issue.created_at
}

if (newestAnnounced) {
  try {
    await deps.kv.put(ISSUE_CURSOR_KEY, newestAnnounced)
  } catch (err) {
    logError('[cloud-hooks] issue cursor write failed', err)
  }
}
```

Keep the field's real type (`created_at` may be `string | number`; use the same
type as the existing `newest`).

**Verify**: `rg -n 'newestAnnounced|if \(!sent\) break' apps/cloud-hooks/src/issues.ts` → both present; `cd apps/cloud-hooks && pnpm run type-check` → exit 0.

### Step 2: Regression test

In `issues.test.ts` (existing fake notifier at `:127-172`), add a case where
`notify` returns `false` for the second issue: assert the first issue was
announced, the second was attempted, the third was NOT attempted, and the KV
cursor equals the first issue's `created_at` (not the batch's newest). Then
temporarily revert Step 1 and confirm the test fails.

**Verify**: `cd apps/cloud-hooks && bun test src/issues.test.ts --isolate` → pass.

## Test plan

One regression case: failed delivery freezes the cursor before the failed
issue, so it is retried next run (at-least-once, never lost).

## Done criteria

- [ ] Cursor derives from the last successfully announced issue
- [ ] The regression test fails on the old code
- [ ] cloud-hooks tests and type-check pass
- [ ] `git status --short` lists only the two in-scope files

## STOP conditions

- `created_at` is not monotonic in the issue list (report; the cursor design assumes oldest-first).
- Other callers rely on the cursor advancing past failures (report).

## Maintenance notes

- At-least-once delivery means a duplicate announcement after a crash between send and cursor write; that is preferred over loss.
