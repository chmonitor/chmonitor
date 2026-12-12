# Plan 177: Bind the owner in the remaining connection-session callers

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/routes/api/v1/browser-connections apps/dashboard/src/lib/compare`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/162-bind-session-token-owner.md (must be merged first)
- **Category**: security
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Plan 162 bound the session owner in `browser-connections/sessions.ts` and `proxy.ts`, but three other callers of `resolveProxyCredentials` still pass no expected owner, so a leaked session token remains usable through them. SEC-04 is only closed when every resolve path enforces the owner.

## Current state

- `apps/dashboard/src/routes/api/v1/browser-connections/charts/$name.ts` and `tables/$name.ts` call `resolveProxyCredentials(...)` with a null/undefined owner.
- `apps/dashboard/src/lib/compare/merged-diff-hosts.ts` does the same.
- Plan 162 added an owner-resolution helper (find it: `rg -n 'resolveSessionOwner' apps/dashboard/src`) and changed the store check to reject a null-owner row when an owner is expected (`connection-sessions/store.ts`).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Route tests | `cd apps/dashboard && bun test src/routes/api/v1/browser-connections --isolate` | pass |
| Compare tests | `cd apps/dashboard && bun test src/lib/compare --isolate` | pass |
| Typecheck | `cd apps/dashboard && pnpm run type-check` | exit 0 |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/connection-sessions/owner.ts` (create: the shared helper extracted from the two routes)
- `apps/dashboard/src/routes/api/v1/browser-connections/proxy.ts` and
  `sessions.ts` (replace their private duplicate with the shared import)
- The three caller files above.
- Their tests.

**Out of scope**:
- `store.ts` (plan 162 owns it).
- The OSS anonymous flow (no Clerk → no owner → unchanged).

## Git workflow

- Branch: `fix/session-owner-remaining-callers`
- Conventional commit, e.g. `fix(security): bind the owner in every session resolve path`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Extract the helper

`rg -n 'resolveSessionOwner' apps/dashboard/src` → today it is a private
function duplicated in `proxy.ts` and `sessions.ts` (about 15 lines each,
identical). Move the body into `apps/dashboard/src/lib/connection-sessions/owner.ts`,
export it, and make both routes import it. Behaviour must not change: keep the
cloud + Clerk + no-valid-\`chm_\`-API-key guard and the \`|| null\` exactly as
in the existing copy (read both copies first and diff them).

**Verify**: `rg -n 'function resolveSessionOwner' apps/dashboard/src` → one
definition, in `owner.ts`; `rg -n 'resolveSessionOwner' apps/dashboard/src` →
imports in both routes plus the new callers.

### Step 2: Pass the owner

In each caller, resolve the expected owner with the shared helper (cloud +
authenticated only; `null` otherwise) and pass it as the second argument to
`resolveProxyCredentials`. Do not change the OSS path.

**Verify**: `rg -n 'resolveProxyCredentials' apps/dashboard/src` → every call site except the OSS-only path passes the resolved owner; `rg -n 'resolveProxyCredentials\([^)]*null' apps/dashboard/src` → no match.

### Step 3: Tests

Extend the route tests (or add one) asserting that a session minted for user A is rejected for user B on the charts/tables path in cloud mode. If the harness cannot simulate cloud + user, add a store-level test instead and say so.

**Verify**: `cd apps/dashboard && bun test src/routes/api/v1/browser-connections src/lib/compare --isolate` → pass.

## Test plan

One cross-user rejection test per resolve path (or a store-level equivalent when the route harness lacks cloud auth).

## Done criteria

- [ ] No resolve path passes a null owner while an owner is resolvable
- [ ] OSS anonymous flow unchanged
- [ ] Targeted tests and typecheck pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- The helper is not exported (report before duplicating it).
- A caller cannot access the request (then report which and why).

## Maintenance notes

- Any new `resolveProxyCredentials` caller must pass the owner; a repo test could enforce it later.
