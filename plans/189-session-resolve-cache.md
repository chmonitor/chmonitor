# Plan 189: Cache resolved connection credentials briefly

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result. If a "STOP conditions"
> item occurs, stop and report. The reviewer maintains `plans/README.md`; do not
> edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/connection-sessions/store.ts apps/dashboard/src/lib/connection-query/resolve-credentials.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MED (a cache delays revocation by its TTL)
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Every chart/table request for a browser or database connection re-reads the session row from D1 and AES-decrypts it. A page with ~15 charts does ~15 identical reads + decrypts per refresh cycle. A short, bounded, per-tenant cache removes that without changing the revocation story beyond the TTL.

## Current state

- `apps/dashboard/src/lib/connection-sessions/store.ts:75-108`: `resolveConnectionSession` does a D1 `SELECT` and `decryptCredentials` per call.
- `apps/dashboard/src/lib/connection-query/resolve-credentials.ts:19`: resolves a browser session per request.
- Callers: `routes/api/v1/browser-connections/charts/$name.ts:61`, `tables/$name.ts:72`, `routes/api/v1/user-connections/charts/$id.ts:89` (`store.getCredentials`).
- The client already caches its session token (`lib/connection-sessions/session-manager.ts:17-22`).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Session tests | `cd apps/dashboard && bun test src/lib/connection-sessions --isolate` | pass |
| Route tests | `cd apps/dashboard && bun test src/routes/api/v1/browser-connections --isolate` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/connection-sessions/resolve-cache.ts` (create)
- `apps/dashboard/src/lib/connection-sessions/resolve-cache.test.ts` (create)
- `apps/dashboard/src/lib/connection-sessions/store.ts` (use + invalidate)

**Out of scope**:
- The route files (they call the store, which caches).
- The client-side session manager.
- Encryption.

## Git workflow

- Branch: `perf/session-resolve-cache`
- Conventional commit: `perf(connections): cache resolved session credentials briefly`
- No push, no PR.

## Steps

### Step 1: Add the cache

`resolve-cache.ts`: a tiny TTL map (no dependency):

```ts
export const RESOLVE_CACHE_TTL_MS = 30_000
export function cachedResolve<T>(key: string, load: () => Promise<T>): Promise<T>
export function clearResolveCache(prefix?: string): void
```

Rules: entries expire after 30s; a failed load is not cached; the map is
bounded (evict oldest beyond e.g. 500 entries); keys are opaque strings.

**Verify**: unit tests for hit (load called once), expiry (fake timers or an injected `now`), error not cached, bounded eviction, prefix clear.

### Step 2: Use it in the store

- In `resolveConnectionSession(token, expectedUserId, fingerprint)`: cache by
  `session:${token}` **only after** the owner/fingerprint checks pass, and store
  the returned payload. Never cache a rejected lookup.
- In `getCredentials(...)`: cache by `conn:${userId}:${connectionId}`.
- Invalidate in the revoke path(s) (`rg -n 'revoke|delete' apps/dashboard/src/lib/connection-sessions/store.ts`): call `clearResolveCache('session:')` (and the conn prefix where appropriate).

**Verify**: a store test spies the D1/decrypt path: two resolves of the same
token in one test read once; after `clearResolveCache`, twice; a token for
another user is never served from the first user's cache entry (key isolation
test).

### Step 3: Regression

**Verify**: `bun test src/lib/connection-sessions --isolate` and
`bun test src/routes/api/v1/browser-connections --isolate` → pass;
`pnpm run build` → exit 0.

## Test plan

Cache hit/expiry/error/eviction/clear; store-level single-read; cross-user isolation. Existing session tests unchanged.

## Done criteria

- [ ] Repeated resolves within 30s hit the cache
- [ ] Rejections and failures are never cached
- [ ] Revocation clears the cache
- [ ] Targeted suites and build pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- The revoke path is outside `store.ts` (report where it is; do not widen silently).
- The session payload contains mutable objects shared across callers (cache a deep copy, or report).

## Maintenance notes

- 30s is the revocation delay ceiling; do not raise it without a product decision.
- Reviewer: check the cache key includes the tenant identity and that no rejected lookup is cached.
