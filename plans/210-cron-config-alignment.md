# Plan 210: Align the repo's cron config with the pruned account

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result. If a "STOP conditions" item occurs, stop and report. The reviewer maintains `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/wrangler.toml apps/cloud-hooks/wrangler.toml scripts/cron-triggers.test.ts scripts/patch-wrangler-env.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW-MED (a wrong triggers block can make a deploy red)
- **Depends on**: the account prune (done: hooks has exactly `*/15`, dash/preview deleted and redeploying)
- **Category**: dx
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The account now has 4 cron triggers (hooks `*/15` + three non-chmonitor OMA ones), under the free limit of 5. The repo must match so a deploy cannot bring back the dead dashboard crons or drop the hooks schedule: `chmonitor-dash` still documents four inert crons, and `chmonitor-hooks` has no `[triggers]` block (so its `*/15` exists only because it was set out-of-band).

## Current state

- `apps/dashboard/wrangler.toml:257-258`:
  `[triggers] crons = ["0 3 * * *", "0 8 * * 1", "0 8 1 * *", "*/10 * * * *"]` with comments saying it is INERT (the deploy deletes the key).
- `apps/cloud-hooks/wrangler.toml:78-89`: no `[triggers]`, with a comment saying any schedules PUT fails while over budget and to re-attach `*/15` when budget returns.
- `scripts/cron-triggers.test.ts` pins the deploy's trigger handling; `scripts/patch-wrangler-env.ts` deletes the dashboard triggers.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Cron tests | `bun test scripts/cron-triggers.test.ts` | pass |
| Deploy scripts tests | `bun test scripts --isolate` | pass |
| TOML parse | `bun -e "import {parse} from 'smol-toml'; for (const f of ['apps/dashboard/wrangler.toml','apps/cloud-hooks/wrangler.toml']) parse(await Bun.file(f).text()); console.log('ok')"` (or the repo's TOML parser) | `ok` |

## Scope

**In scope**: both wrangler files, `scripts/cron-triggers.test.ts`, and any test asserting the dashboard trigger array.

**Out of scope**: the deploy workflows and the schedule of any other Worker.

## Steps

1. In `apps/dashboard/wrangler.toml`, delete the `[triggers]` block and rewrite its comment to: the dashboard has no cron schedules; the sweep is driven by hooks forwarding, and the account stays within the free-plan 5-cron cap. Update `scripts/cron-triggers.test.ts` if it asserts the array.
2. In `apps/cloud-hooks/wrangler.toml`, add:
   ```toml
   # One trigger only. The scheduled() handler runs everything per tick and
   # dispatches the daily/weekly work off event.scheduledTime.
   [triggers]
   crons = ["*/15 * * * *"]
   ```
   and rewrite the "NO [triggers] block" comment to record the 2026-12-12 prune (account at 4/5).
3. Run the tests and the TOML parse.

## Done criteria

- [ ] Dashboard wrangler has no `[triggers]`
- [ ] Hooks wrangler has exactly `*/15`
- [ ] Cron/deploy script tests pass
- [ ] No workflow or other Worker changed

## STOP conditions

- A test asserts the dashboard's four crons as intended behavior (report it before changing).
- The patch script's `delete generated.triggers` becomes dead and its test fails (update the test to the new no-op contract, or report if the script must change).

## Maintenance notes

- Free plan: 5 cron triggers per ACCOUNT. Any new Worker cron must fit in the remaining slot.
