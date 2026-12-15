# Plan 182: Thread the session owner into the merged-diff host path

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/compare apps/dashboard/src/routes`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plan 177 (PR with the shared `resolveSessionOwner`)
- **Category**: security
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Plan 177 bound the session owner on the charts/tables resolve paths but stopped here: `lib/compare/merged-diff-hosts.ts` resolves browser-connection sessions without an owner because the `Request` lives in its callers. Until this lands, a leaked session token is still usable through the schema/settings diff path.

## Current state

- `apps/dashboard/src/lib/compare/merged-diff-hosts.ts:106-109` calls `resolveProxyCredentials(..., null)` (inside `listBrowserPeers(sessions)` reached from `resolveMergedDiffHosts({ bindings, browserSessions })`).
- Its callers `schema-diff.ts` and `settings-diff.ts` hold the `Request`.
- `apps/dashboard/src/lib/connection-sessions/owner.ts` exports `resolveSessionOwner(request)` (from plan 177).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Compare tests | `cd apps/dashboard && bun test src/lib/compare --isolate` | pass |
| Diff route tests | `cd apps/dashboard && bun test src/routes --isolate -t 'diff'` | pass or no matching tests |
| Typecheck | `cd apps/dashboard && pnpm run type-check` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/compare/merged-diff-hosts.ts`
- The two diff route files that call `resolveMergedDiffHosts` (`rg -n 'resolveMergedDiffHosts' apps/dashboard/src`)
- Their tests

**Out of scope**:
- `owner.ts`, `proxy.ts`, `sessions.ts` (plan 177 owns them).
- The OSS anonymous flow.

## Git workflow

- Branch: `fix/merged-diff-owner`
- Conventional commit, e.g. `fix(security): bind the session owner in merged diff hosts`
- No push, no PR.

## Steps

### Step 1: Pass the owner down

Add an optional `owner?: string | null` parameter to `resolveMergedDiffHosts`
and forward it to `listBrowserPeers`, which passes it as the second argument of
`resolveProxyCredentials` instead of `null`.

**Verify**: `rg -n 'resolveProxyCredentials' apps/dashboard/src/lib/compare/merged-diff-hosts.ts` → the call passes a variable, not `null`.

### Step 2: Resolve it in the callers

In each caller route, `const owner = await resolveSessionOwner(request)` and
pass it in. Do not change the OSS path (helper returns null without Clerk).

**Verify**: `rg -n 'resolveSessionOwner' apps/dashboard/src/routes | rg 'diff'` → both callers import and call it.

### Step 3: Tests

Add or extend a compare/route test showing a session minted for user A is
rejected for user B through this path (or a store-level equivalent if the route
harness cannot simulate cloud auth; say which).

**Verify**: `cd apps/dashboard && bun test src/lib/compare --isolate` → pass.

## Done criteria

- [ ] No `resolveProxyCredentials(..., null)` remains on the diff path
- [ ] Typecheck and targeted tests pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- A caller has no `Request` (report which).
- Threading the owner changes the returned peer list shape (report).

## Maintenance notes

- Any new `resolveMergedDiffHosts` caller must pass the owner; a repo test could enforce it later.
