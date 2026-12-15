# Plan 174: Investigate the sweep master switch excluding D1 routes and subscriptions

> **Executor instructions**: Follow this plan step by step. This is an
> INVESTIGATE plan: the deliverable is a characterization test plus a
> documented verdict (and the smallest fix if the verdict is "bug"). Run every
> verification command and confirm the expected result. If a "STOP conditions"
> item occurs, stop and report. The reviewer maintains `plans/README.md`; do not
> edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/health/sweep/resolve-config.ts apps/dashboard/src/lib/health/server-alert-config.ts apps/dashboard/src/lib/health/sweep/run-host.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S-M
- **Risk**: MED (widening the switch changes when alerts start firing)
- **Depends on**: none
- **Category**: bug (investigate)
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The health sweep's master switch is `isAnyAlertChannelEnabled()`, which only inspects env-configured channels. An installation whose only destinations are D1 alert routes, custom webhook targets or outbound webhook subscriptions therefore stays in dry run: nothing fires and no `alert.fired`/`alert.resolved` bus event is emitted. The module comments say the bus is deliberately its own channel and must fire regardless of legacy env channels, so the code and the stated intent disagree. Confidence is MED: behaviour is verified, intent is inferred from comments.

## Current state

- `apps/dashboard/src/lib/health/sweep/resolve-config.ts:135-141`:
  ```ts
  // Master switch for `dispatchFinding` (dedup + every channel, INCLUDING the
  // webhook-subscriptions bus). Deliberately NOT ANDed with "is any legacy
  // channel configured" (#2664) ...
  const alertingEnabled = isAnyAlertChannelEnabled()
  ```
- `apps/dashboard/src/lib/health/server-alert-config.ts:854-874` `isAnyAlertChannelEnabled()` checks env channels only.
- `apps/dashboard/src/lib/health/sweep/run-host.ts:251,381` skip `dispatch()` when false.
- `apps/dashboard/src/lib/health/sweep/dispatch/index.ts:488-496` states the bus is its own channel.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Targeted tests | `cd apps/dashboard && bun test src/lib/health/sweep --isolate` | pass |
| Typecheck | `cd apps/dashboard && pnpm run type-check` | exit 0 |

## Scope

**In scope**:
- The characterization test file for the sweep config (find the existing one: `rg --files apps/dashboard/src/lib/health/sweep | rg test`)
- `apps/dashboard/src/lib/health/sweep/resolve-config.ts` (only if the verdict is "bug", as a MED-risk change)

**Out of scope**:
- `dispatch/index.ts`, dedup, channel adapters.

## Git workflow

- Branch: `investigate/sweep-master-switch`
- Conventional commit, e.g. `test(health): characterize the sweep master switch`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Characterize

Write a test that builds a resolved config with NO env channel but WITH one D1 alert route (or a custom target/subscription, whichever the config exposes) and asserts the current `alertingEnabled` value. Record the actual value in your report.

**Verify**: the test passes and documents today's behaviour.

### Step 2: Decide

Read `run-host.ts:240-260,375-390` and `dispatch/index.ts:480-500`. Answer in writing:
1. With `alertingEnabled = false`, is `dispatch` fully skipped (no bus emit, no dedup commit)?
2. Is there another path (cron, manual trigger, `HEALTH_ALERT_ENABLED=true`) that turns it on?
3. Which reading is intended: "no destination configured at all → dry run" or "env channels only → dry run"?

### Step 3: Fix only if the verdict is "bug"

If the bus/routes should fire independently:
```ts
const alertingEnabled =
  isAnyAlertChannelEnabled() ||
  hasServerAlertRoutes() ||      // use the real accessors present in this file/context
  hasCustomTargets() ||
  hasSubscriptions()
```
Use the actual functions available (find them with `rg -n 'has.*Route|listSubscriptions' apps/dashboard/src/lib/health apps/dashboard/src/lib/events`). Update the comments to match. Update the characterization test to the intended value and add a test that an explicit `HEALTH_ALERT_ENABLED=false` still disables everything (kill switch).

If the verdict is "intended", no source change: update the comments to say env channels gate the master switch, and leave the characterization test.

**Verify**: `cd apps/dashboard && bun test src/lib/health/sweep --isolate` → pass.

## Test plan

One characterization test; if fixed, one kill-switch test. No existing test may change from pass to skip.

## Done criteria

- [ ] The characterization test documents the behaviour
- [ ] A written verdict exists in the report (bug vs intended)
- [ ] If bug: routes/subscriptions fire, explicit false still kills
- [ ] Targeted tests and typecheck pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- No config surface exposes routes/targets/subscriptions to the resolver (report; the fix is bigger).
- The change would make alerts fire on installations that intentionally relied on dry run (report the risk instead of widening).

## Maintenance notes

- The master switch is a safety surface: any widening needs the kill-switch test and a note in `docs/knowledge/`.
