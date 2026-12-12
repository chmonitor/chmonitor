# Plan 201: Save PeerDB mirror alert rules under the owner the sweep reads

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result. If a "STOP conditions"
> item occurs, stop and report. The reviewer maintains `plans/README.md`; do not
> edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/routes/api/v1/health/peerdb-rules.ts apps/dashboard/src/lib/health/server-sweep.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW-MED (owner scoping)
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `3e7e48dda`, 2026-12-09
- **Issue**: #4457

## Why this matters

A signed-in user saves PeerDB mirror alert rules through the route, but the sweep resolves them under the instance owner, so the saved rules never affect scheduled checks. It is the same owner mismatch as #4446, whose instance-settings decision should be followed.

## Current state

- `apps/dashboard/src/routes/api/v1/health/peerdb-rules.ts` saves under the signed-in owner.
- `apps/dashboard/src/lib/health/server-sweep.ts` reads PeerDB rules under the instance owner.
- #4446 decided instance-level settings are stored under the instance owner; mirror that fix (`git log --oneline --grep='4446'` and read that commit).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Route tests | `cd apps/dashboard && bun test src/routes/api/v1/health --isolate` | pass |
| Sweep tests | `cd apps/dashboard && bun test src/lib/health --isolate` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/routes/api/v1/health/peerdb-rules.ts`
- Its test file

**Out of scope**: the sweep reader (it is correct under the instance-owner decision), other settings routes.

## Git workflow

- Branch: `fix/peerdb-rules-owner`
- Conventional commit: `fix(health): save peerdb mirror rules under the instance owner`
- No push, no PR.

## Steps

### Step 1: Confirm the decision

`git show <4446 commit>` and `rg -n 'instance owner|INSTANCE_OWNER|ownerId' apps/dashboard/src/lib/health/*.ts | head`. Record which owner constant the other instance settings use.

### Step 2: Align the route

Use the same instance-owner value the sweep and the other instance-settings routes use for the PeerDB rule store. Do not invent a new constant.

**Verify**: `rg -n 'owner' apps/dashboard/src/routes/api/v1/health/peerdb-rules.ts` → the same owner as the sweep.

### Step 3: Route test

Add a test where a rule saved through the route changes what the sweep resolves (call the store the sweep reads, or assert the saved row's owner equals the sweep's owner key). Follow the existing route tests.

**Verify**: `cd apps/dashboard && bun test src/routes/api/v1/health src/lib/health --isolate` → pass.

## Test plan

One owner-alignment test that fails on the old owner value.

## Done criteria

- [ ] Saved rules are visible to the sweep
- [ ] No new owner constant
- [ ] Targeted tests and build pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- #4446's decision differs from what the sweep does today (report both).
- The route intentionally keeps a per-user owner for multi-tenant reasons (report).

## Maintenance notes

- Instance-level settings belong to the instance owner; per-user settings to the Clerk owner. Keep the boundary explicit in the route comment.
