# Plan 202: Make the notification-limits panel refuse to clear saved values

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result. If a "STOP conditions"
> item occurs, stop and report. The reviewer maintains `plans/README.md`; do not
> edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/components/health/notification-limits-panel.tsx`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `3e7e48dda`, 2026-12-09
- **Issue**: #4456

## Why this matters

The panel can silently erase saved notification limits: a partial number like `1e` parses to an empty string, so Save sends `null`, clears the stored limit, and reports success. If the initial GET fails with anything but 501, Save stays enabled with blank fields and clears both limits. The user must be told, and the Save must be disabled.

## Current state

`apps/dashboard/src/components/health/notification-limits-panel.tsx`:
- `:28` (load/error state), `:75-78` (number parsing), `:153` (Save).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Component tests | `cd apps/dashboard && bun test src/components/health --isolate -t 'notification limits'` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/components/health/notification-limits-panel.tsx`
- Its test file (find: `rg --files apps/dashboard/src/components/health | rg notification-limits`)

**Out of scope**: the API route and the store.

## Git workflow

- Branch: `fix/notification-limits-input`
- Conventional commit: `fix(alerts): disable save on invalid or unloaded limits`
- No push, no PR.

## Steps

### Step 1: Strict parsing

Parse each field as: empty string → "untouched" (`undefined`, not `null`);
otherwise `Number(value)`, and if `!Number.isFinite(n) || n <= 0` treat it as
**invalid** (keep the raw draft, do not convert to empty/null).

**Verify**: `1e` and `abc` are invalid; `0` is invalid (a limit of zero is not a
meaningful "unlimited" unless the API says so: check the route's contract first
and follow it); an empty field is untouched.

### Step 2: Gate Save

- Save is disabled when any field is invalid.
- Save is disabled when the initial load failed with a non-501 error (track `loadError`), and the panel shows the error.
- On save, send only changed fields; an untouched field is omitted, never `null`.
- Show inline validation text ("enter a positive number").

**Verify**: component tests (follow the existing testing-library pattern):
1. type `1e` → Save disabled, no request on click.
2. a failed load (500) → Save disabled and an error is visible.
3. a 501 load → the panel shows "not configured" and Save stays disabled.
4. clearing a field on purpose and saving still clears it (explicit clear must remain possible: confirm with the API contract).

### Step 3: Regression

**Verify**: `cd apps/dashboard && bun test src/components/health --isolate -t 'notification limits'` → pass; `pnpm run build` → exit 0.

## Test plan

Four component cases above; each must fail on the old code (prove case 1 at least by temporarily reverting).

## Done criteria

- [ ] `1e` can never clear a saved limit
- [ ] A failed load disables Save
- [ ] Explicit clear still works if the API supports it
- [ ] Tests and build pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- The API treats `0` as "unlimited" (then `0` is valid; follow the contract).
- No component test harness exists for this panel (report; add one following a sibling panel).

## Maintenance notes

- Never map "unparseable" to "empty": that is the bug class here.
