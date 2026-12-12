# Plan 169: Sanitize the ntfy `Title` header in report delivery

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/insights/report-delivery.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Every scheduled report delivered to ntfy fails before it leaves the Worker. The `Title` header carries an em dash (U+2014), and `fetch` rejects header values with code points above 0x7e. The throw is swallowed by `timedPost`'s catch and audited as a failure, so reports silently never arrive and nothing looks broken. The alert ntfy path already sanitizes; the report path forgot to.

## Current state

- `apps/dashboard/src/lib/insights/report-delivery.ts:57-60`:
  ```ts
  function reportSubject(report: WeeklyReport): string {
    const s = report.summary
    return `${PERIOD_LABEL[s.period ?? 'weekly']} health report — ${s.hostLabel}`
  }
  ```
- `report-delivery.ts:185-198` posts with `Title: subject`.
- `apps/dashboard/src/lib/health/adapters/ntfy.ts:48-65` documents that `fetch`
  throws outside printable ASCII and exports
  `sanitizeHeaderValue(value)` for exactly this.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Report-delivery tests | `cd apps/dashboard && bun test src/lib/insights/report-delivery.test.ts --isolate` | pass |
| Typecheck | `cd apps/dashboard && pnpm run type-check` | exit 0 |
| Lint | `pnpm exec biome check apps/dashboard/src/lib/insights/report-delivery.ts` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/insights/report-delivery.ts`
- `apps/dashboard/src/lib/insights/report-delivery.test.ts`

**Out of scope**:
- `health/adapters/ntfy.ts` (reuse its exported helper; do not change it).
- Other delivery channels.

## Git workflow

- Branch: `fix/ntfy-report-title-header`
- Conventional commit, e.g. `fix(insights): sanitize the ntfy title header`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Sanitize the header

In `report-delivery.ts`, import `sanitizeHeaderValue` from
`@/lib/health/adapters/ntfy` and change the header to:

```ts
Title: sanitizeHeaderValue(subject),
```

Leave the body untouched (it is UTF-8 and carries the full subject).

**Verify**: `rg -n 'Title:' apps/dashboard/src/lib/insights/report-delivery.ts` → the value is wrapped in `sanitizeHeaderValue(`.

### Step 2: Test it

Extend `report-delivery.test.ts` with a case that delivers a report whose host
label contains a non-ASCII character (or just relies on the em dash in the
subject) to a mocked ntfy fetch, and asserts:
- the `Title` header value matches `/^[\x20-\x7e]*$/`,
- the post was attempted (not skipped).

Follow the file's existing fetch-mocking pattern.

**Verify**: `cd apps/dashboard && bun test src/lib/insights/report-delivery.test.ts --isolate` → pass, including the new case. Then temporarily revert Step 1 and confirm the new case fails, and restore.

## Test plan

One new case in the existing report-delivery suite; red on the old header, green
after.

## Done criteria

- [ ] `Title` is sanitized
- [ ] The new test fails without the fix and passes with it
- [ ] `pnpm run type-check` exits 0
- [ ] `git status --short` lists only the two in-scope files

## STOP conditions

- `report-delivery.test.ts` has no fetch mock to reuse (report its pattern).
- Importing from `health/adapters/ntfy` creates a dependency cycle (depcruise would fail): then inline a local sanitizer and note it.

## Maintenance notes

- Any new HTTP header built from user/report text must be ASCII-sanitized; the
  alert adapter is the reference implementation.
