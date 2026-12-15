# Plan 195: Cache `getCredentials` in the connection stores (the `conn:` half of 189)

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result. If a "STOP conditions"
> item occurs, stop and report. The reviewer maintains `plans/README.md`; do not
> edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/connection-store apps/dashboard/src/lib/connection-sessions/resolve-cache.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S-M
- **Risk**: MED (a cache delays revocation by its TTL)
- **Depends on**: plan 189 (PR #4502, `resolve-cache.ts`)
- **Category**: perf
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Plan 189 cached browser/session credential resolution but stopped here: `getCredentials(userId, connectionId)` is a method of each `ConnectionStore` implementation, so a page still re-reads and decrypts the same connection row per chart request. This completes the intent with the same 30s bounded cache and the same revocation ceiling.

## Current state

- `apps/dashboard/src/lib/connection-store/d1-store.ts:249`,
  `clickhouse-store.ts:248`, `postgres-store.ts:238`: `getCredentials`.
- `apps/dashboard/src/lib/connection-sessions/resolve-cache.ts` (from 189)
  exports `cachedResolve(key, load)` and `clearResolveCache(prefix?)`.
- Delete/update paths live in the same store files.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Connection-store tests | `cd apps/dashboard && bun test src/lib/connection-store --isolate` | pass |
| Session tests | `cd apps/dashboard && bun test src/lib/connection-sessions --isolate` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/connection-store/{d1-store,clickhouse-store,postgres-store}.ts`
  (only `getCredentials` and the update/delete invalidation)
- Their tests

**Out of scope**:
- `resolve-cache.ts` (reuse it; do not change its TTL).
- Routes and UI.

## Git workflow

- Branch: `perf/connection-store-credential-cache`
- Conventional commit: `perf(connections): cache getCredentials in the connection stores`
- No push, no PR.

## Steps

### Step 1: Wrap the read

In each store's `getCredentials`, wrap the existing body in
`cachedResolve('conn:' + userId + ':' + connectionId, () => <existing load>)`.
Return a `structuredClone` per caller (same rule as 189). Never cache a rejection
(the helper already evicts rejections).

**Verify**: for the D1 store, a test counts the underlying query: two gets → one read; a failed get is not cached (second call re-reads); two different users/connection ids do not share entries.

### Step 2: Invalidate on write

In each store's update/delete path, call
`clearResolveCache('conn:' + userId + ':' + connectionId)` (or the exact prefix
used). If a bulk delete exists, clear all `conn:` entries.

**Verify**: a test updates a connection after a cached get and asserts the next get re-reads the new value.

### Step 3: Regression

**Verify**: `bun test src/lib/connection-store --isolate` and
`bun test src/lib/connection-sessions --isolate` → pass; `pnpm run build` → exit 0.

## Test plan

Per store: cache hit, rejection not cached, tenant isolation, invalidation on update/delete, mutation isolation.

## Done criteria

- [ ] Repeated gets within 30s hit the cache per store
- [ ] Writes invalidate
- [ ] No rejected lookup cached; callers get copies
- [ ] Targeted suites and build pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- A store's `getCredentials` has side effects (do not cache it; report).
- The update/delete path is outside the store files (report where).

## Maintenance notes

- The 30s revocation ceiling now applies to connection edits too; keep it consistent with 189.
- Reviewer: confirm every write path invalidates and no plaintext credential object is shared between callers.
