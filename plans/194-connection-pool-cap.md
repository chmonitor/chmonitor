# Plan 194: Make the connection pool's advertised cap real (or stop advertising it)

> **Executor instructions**: Follow this plan step by step. This is an
> investigate-then-fix plan: first characterize, then apply the smallest correct
> fix. Run every verification command and confirm the expected result. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- packages/clickhouse-client/src/clickhouse/connection-pool.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S-M
- **Risk**: MED (evicting an in-use client would break queries)
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`MAX_POOL_SIZE` is reported in the pool stats as if it bounded the pool, but inserts never check it: only a 5-minute idle sweep removes entries. In a multi-tenant isolate with many distinct host/user/password/database keys, the pool can grow past the configured value while the knob gives a false sense of a bound. This needs measurement before it is treated as more than a latent memory risk.

## Current state

`packages/clickhouse-client/src/clickhouse/connection-pool.ts`:
- `:17` `MAX_POOL_SIZE`
- `:62-76` idle eviction (5 minutes)
- `:78` `getPooledClient` inserts unconditionally
- `:114`, `:119` stats report the limit

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Pool tests | `bun test packages/clickhouse-client --isolate` | pass |
| Typecheck package | `cd packages/clickhouse-client && pnpm run type-check` | exit 0 |

## Scope

**In scope**: `connection-pool.ts` and its test file.

**Out of scope**: the ClickHouse client wrapper, callers, configuration.

## Git workflow

- Branch: `perf/connection-pool-cap`
- Conventional commit: `perf(clickhouse): enforce the connection pool cap on idle entries`
- No push, no PR.

## Steps

### Step 1: Characterize

Read the file. Add a test that creates `MAX_POOL_SIZE + 5` distinct keys within the idle window and asserts the current pool size behavior (it exceeds the cap today). That test documents the defect.

**Verify**: the test fails against a `size <= MAX_POOL_SIZE` assertion today and passes when asserting the observed overflow (write it to document, then flip it in Step 2).

### Step 2: Enforce on idle entries only

In `getPooledClient`, when inserting a new entry and the pool is at or above `MAX_POOL_SIZE`:
- evict the least-recently-used entry with `inUse === 0` (update the idle timestamp on use),
- if every entry is in use, allow a temporary overflow (never break a live query) and keep the stats honest.

Keep the 5-minute idle sweep.

**Verify**: tests assert (a) the pool never exceeds the cap while idle entries exist, (b) an in-use client is never evicted (hold it, churn others), (c) stats report the real size and the cap.

### Step 3: Regression

**Verify**: `bun test packages/clickhouse-client --isolate` → pass; `cd packages/clickhouse-client && pnpm run type-check` → exit 0.

## Test plan

Overflow characterization, cap enforcement, in-use protection, stats honesty.

## Done criteria

- [ ] Pool stays within the cap when idle entries exist
- [ ] In-use clients are never evicted
- [ ] Stats do not lie
- [ ] Package tests and type-check pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- Entries have no `inUse`/last-used tracking (report; adding it widens the change).
- Eviction would close a client still referenced outside the pool (check the release path first).

## Maintenance notes

- If overflow-while-busy turns out common, the cap should be raised rather than the rule relaxed.
- Reviewer: confirm every evicted client is closed exactly once.
