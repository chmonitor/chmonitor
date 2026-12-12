# Plan 187: Stop the 30s global refresh from overriding per-query cadences

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result. If a "STOP conditions"
> item occurs, stop and report. The reviewer maintains `plans/README.md`; do not
> edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/query/provider.tsx apps/dashboard/src/components/header/refresh-countdown.tsx apps/dashboard/src/lib/swr/chart-freshness.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MED (user-visible refresh behavior)
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Two refresh mechanisms exist: per-query `refetchInterval`/`staleTime` (with charts deliberately set to 5 minutes or never) and a global 30s countdown that invalidates **every active query**. The global tick wins, so slow-cadence and never-refresh queries are refetched anyway, multiplying the page-wide request fan-out. The fix must keep an explicit manual "refresh now" behavior while letting per-query cadence govern the automatic tick.

## Current state

- `apps/dashboard/src/lib/query/provider.tsx:12-27`: `invalidateActiveQueriesInBatches(queryClient)` batches all `type: 'active'` queries and invalidates them.
- `apps/dashboard/src/lib/query/provider.tsx:148`: listens for the `swr:revalidate` event.
- `apps/dashboard/src/components/header/refresh-countdown.tsx:25`: dispatches `swr:revalidate` on a timer.
- `apps/dashboard/src/lib/context/app-context.tsx:65`: the refresh interval defaults to 30s.
- `apps/dashboard/src/lib/swr/chart-freshness.ts:53-83`: `VERY_SLOW_5M` and `NEVER` cadences exist for heatmaps/storage/usage charts.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Query tests | `cd apps/dashboard && bun test src/lib/query --isolate` | pass |
| Header tests | `cd apps/dashboard && bun test src/components/header --isolate` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/query/provider.tsx`
- `apps/dashboard/src/components/header/refresh-countdown.tsx`
- `apps/dashboard/src/lib/query/query-client.ts` (only the client-wide `refetchInterval: false` default, see Step 4)
- Their tests

**Out of scope**:
- `chart-freshness.ts` values (they are the policy this plan honors, not changes).
- Any chart's `refreshInterval`.

## Git workflow

- Branch: `perf/refresh-reconciliation`
- Conventional commit: `perf(query): let per-query cadence govern the auto refresh`
- No push, no PR.

## Steps

### Step 1: Separate automatic from manual refresh

Read `refresh-countdown.tsx`: if the event carries no reason, add one
(`detail: { reason: 'timer' | 'manual' }`) and dispatch `manual` from the button
(if a button exists) and `timer` from the interval.

**Verify**: `rg -n "reason" apps/dashboard/src/components/header/refresh-countdown.tsx` → both reasons present.

### Step 2: Make the global invalidate cadence-aware

In `provider.tsx`, add a pure predicate next to the batcher:

```ts
export function shouldGlobalRefresh(query: { options?: { refetchInterval?: unknown } }): boolean
```

Rule: a query with an explicit `refetchInterval` (a number OR `false`) owns its
own cadence and is skipped by the **timer** refresh; a query with no interval
still gets the global tick. The **manual** refresh keeps invalidating
everything.

Use it inside `invalidateActiveQueriesInBatches(queryClient, { reason })` when
reason is `timer`.

**Verify**: unit tests for the predicate (undefined → true, number → false,
false → false) and an integration-ish test with a QueryClient: a query created
with `refetchInterval: 300_000` is not invalidated by a timer tick but is by a
manual one; a default query is invalidated by both. `bun test src/lib/query --isolate` → pass.

### Step 3: Regression

**Verify**: `cd apps/dashboard && pnpm run build` → exit 0; the header tests pass.

### Step 4: Make the predicate see explicit intervals

A first executor run found `apps/dashboard/src/lib/query/query-client.ts:49` sets a client-wide default `refetchInterval: false`. TanStack merges client defaults into every query's options, so in the real app every query looks like it declared `false` and the timer would skip all of them.

1. Determine why the default exists: `git log -S "refetchInterval: false" --oneline -- apps/dashboard/src/lib/query/query-client.ts` and `rg -n 'refetchInterval' apps/dashboard/src`.
2. If nothing depends on the merged default (TanStack's own default is already no polling), remove that line and add a comment that per-query cadence is authoritative.
3. If something does depend on it, change the predicate to read the observer-level option instead (report which).
4. Add a test using the real app QueryClient factory: a default query IS refreshed by a timer tick, a `refetchInterval: 300_000` query is NOT, and a query explicitly set to `false` is NOT.

**Verify**: `bun test src/lib/query --isolate` → pass; `pnpm run build` → exit 0.

## Test plan

- New predicate unit tests and the QueryClient tick tests above.
- Existing offscreen-polling tests must pass unchanged (they pin that hidden charts stop polling).

## Done criteria

- [ ] Timer refresh skips queries with their own interval; manual refresh does not
- [ ] `NEVER` (refetchInterval false) queries are never auto-refreshed
- [ ] Query and header suites pass; build exits 0
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- There is no manual refresh path (then the timer-only rule still applies; report it).
- A query relies on the global tick *because* it sets `refetchInterval: false` by accident (report the call site instead of changing it).
- `refetchInterval` is not readable from the query options at invalidate time (report the actual shape).

## Maintenance notes

- Rule of thumb: a component that declares a cadence owns it; the global tick is only for queries that declare none.
- Reviewer: confirm hidden-chart polling behavior is unchanged.
