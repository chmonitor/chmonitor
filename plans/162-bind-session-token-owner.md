# Plan 162: Bind browser-connection session tokens to the creating user

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/routes/api/v1/browser-connections/sessions.ts apps/dashboard/src/routes/api/v1/browser-connections/proxy.ts apps/dashboard/src/lib/connection-sessions/store.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: security
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

A browser-connection session token is a bearer credential for stored ClickHouse credentials. It is minted with `userId = null`, resolved with `null`, and the store's ownership check is skipped whenever either side is null. So a leaked token (logs, XSS, shared machine, error report) is usable by any authenticated user for its TTL, and the per-user isolation the session schema was built for is unreachable. Cloud mode already requires authentication on this route; it just never records who.

## Current state

- `apps/dashboard/src/routes/api/v1/browser-connections/sessions.ts:125-126`:
  ```ts
  const payload = toSessionPayload(credentials)
  const session = await createConnectionSession(payload, null)
  ```
- `apps/dashboard/src/routes/api/v1/browser-connections/proxy.ts:79-82`:
  ```ts
  const resolved = await resolveProxyCredentials({ connection, sessionToken }, null)
  ```
- `apps/dashboard/src/lib/connection-sessions/store.ts:100-102`:
  ```ts
  if (expectedUserId && row.user_id && row.user_id !== expectedUserId) return null
  ```
  (same shape at `:118-120` for memory sessions).
- `apps/dashboard/src/lib/conversation-store/auth.ts:25` exports
  `resolveUserId(request)` used by other cloud routes.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Store tests | `cd apps/dashboard && bun test src/lib/connection-sessions --isolate` | all pass |
| Route tests | `cd apps/dashboard && bun test src/routes/api/v1/browser-connections --isolate` | all pass |
| Typecheck | `cd apps/dashboard && pnpm run type-check` | exit 0 |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/routes/api/v1/browser-connections/sessions.ts`
- `apps/dashboard/src/routes/api/v1/browser-connections/proxy.ts`
- `apps/dashboard/src/lib/connection-sessions/store.ts`
- The store's existing test file (extend it) and any route test for these two handlers.

**Out of scope**:
- The OSS anonymous flow (no Clerk → no user id; keep it working).
- Session TTL, fingerprinting, or encryption.
- `conversation-store/auth.ts`.

## Git workflow

- Branch: `fix/session-token-owner`
- Conventional commit, e.g. `fix(security): bind connection sessions to their user`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Mint with the real user id in cloud mode

In `sessions.ts`, when `isCloudModeServer()` and the request is authenticated,
resolve the user id with `resolveUserId(request)` (import from
`@/lib/conversation-store/auth`) and pass it to `createConnectionSession`.
Keep `null` for the unauthenticated/OSS path.

**Verify**: `rg -n 'createConnectionSession' apps/dashboard/src/routes/api/v1/browser-connections/sessions.ts` → the second argument is a variable, not the literal `null`.

### Step 2: Require the owner when resolving

In `proxy.ts`, resolve the expected user id the same way (cloud + authenticated)
and pass it as the second argument to `resolveProxyCredentials`.

**Verify**: `rg -n 'resolveProxyCredentials' apps/dashboard/src/routes/api/v1/browser-connections/proxy.ts` → second argument is not literal `null`.

### Step 3: Close the null hole in the store

In `store.ts`, change both checks to reject when an expected id is supplied but the stored id is missing:

```ts
if (expectedUserId && row.user_id !== expectedUserId) return null
```

and the memory-session equivalent. Keep allowing `expectedUserId` undefined/null
(OSS path).

**Verify**: `rg -n 'expectedUserId &&' apps/dashboard/src/lib/connection-sessions/store.ts` → both lines compare without the `row.user_id &&` short-circuit.

### Step 4: Tests

Extend the store test:
- session stored with `user_id = 'u1'`, resolved with `'u1'` → returns credentials.
- resolved with `'u2'` → null.
- stored with `null`, resolved with `'u1'` → null (the hole this closes).
- stored with `null`, resolved with `null/undefined` → returns (OSS path).

If the route tests can set cloud mode + an authenticated user, add a case asserting the minted row's `user_id` is the resolved id; otherwise state it in the report.

**Verify**: `cd apps/dashboard && bun test src/lib/connection-sessions --isolate` → all pass, including 4 new cases.

## Test plan

Four store cases plus (if feasible) one route case. Pattern: the existing `connection-sessions` store test.

## Done criteria

- [ ] Cloud mint/resolve pass the authenticated user id
- [ ] Store rejects a null-owner session when an owner is expected
- [ ] OSS anonymous flow unchanged
- [ ] Targeted tests pass; typecheck exits 0
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- `resolveUserId` returns `''` in cloud mode for an authenticated request (report; do not bind an empty id).
- Importing `conversation-store/auth` from these routes creates a dependency cycle (depcruise would fail).
- An existing test asserts the null-owner behavior as intended (report it).

## Maintenance notes

- Any new caller of `createConnectionSession`/`resolveProxyCredentials` must pass the owner in cloud mode.
- Reviewer: check the fingerprint check is untouched and the OSS path still passes `null`.
