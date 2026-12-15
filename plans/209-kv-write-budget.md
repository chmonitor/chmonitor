# Plan 209: Bring KV writes back under the free plan's 1,000/day

> **Executor instructions**: PLANNED ONLY for now: do not change KV behavior until the maintainer approves this plan. When approved, follow it step by step. The reviewer maintains `plans/README.md`; do not edit it.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MED (write volume vs. freshness)
- **Depends on**: maintainer approval (KV changes are gated)
- **Category**: perf
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The Workers Free plan allows 1,000 KV writes per day per account. On 2026-12-11 the account did **1,272 writes** (2,078 reads, 17 lists), so writes are over budget by ~27%. By namespace:

| Namespace | Dec 11 writes |
|---|---|
| `chmonitor-version-cache` | **987** |
| `HOOKS_KV` | 206 |
| `KV` | 79 |

`chmonitor-version-cache` is shared by `apps/dashboard/src/lib/version-cache.ts` (ClickHouse version) and `apps/dashboard/src/lib/table-existence-kv-cache.ts` (same binding, different key prefix) plus the table-existence probes from `packages/clickhouse-client`. Exceeding the quota makes later writes fail for the rest of the UTC day, degrading version detection and optional-table checks.

## Current state

- `apps/dashboard/src/lib/version-cache.ts` — KV probe/binding for `CHM_VERSION_CACHE_KV`.
- `apps/dashboard/src/lib/table-existence-kv-cache.ts` — table-existence entries in the same namespace.
- `packages/clickhouse-client/src/clickhouse-version.ts` — per-isolate Map plus the injected L2 KV cache (reads at `:136`, writes at `:165,203`).
- `packages/clickhouse-client/src/table-existence-cache.ts` and `apps/dashboard/src/lib/health/...` probes are the likely bulk: ~170 system tables × hosts per sweep.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Version-cache tests | `cd apps/dashboard && bun test src/lib/version-cache src/lib/table-existence --isolate` | pass |
| clickhouse-client tests | `bun test packages/clickhouse-client --isolate` | pass |
| Analytics (read-only) | the GraphQL `kvOperationsAdaptiveGroups` query in this session's transcript | per-namespace counts |

## Scope

**In scope**: `version-cache.ts`, `table-existence-kv-cache.ts`, the L2 write sites in `clickhouse-version.ts`, and tests.

**Out of scope**: `HOOKS_KV` and generic `KV` writers (separate ownership), the Cloudflare account settings.

## Steps (after approval)

1. Instrument or enumerate every KV write site and estimate writes per day per site (reads are cheap: 100k/day).
2. Cheapest wins first:
   - read-before-write: skip the write when the stored value is unchanged (trades a read for a write);
   - longer TTLs / no negative caching in KV;
   - move table-existence to the Workers Cache API (no KV quota) or keep it in the isolate Map with a short TTL.
3. Keep correctness: a stale entry must never hide a table that exists (fail-open on miss).
4. Verify with unit tests, then with the analytics query after a full day.

## Done criteria

- [ ] Projected writes below 1,000/day with the breakdown shown
- [ ] Tests pass
- [ ] One day later: analytics shows writes under 1,000 and no regression in table-existence behavior

## STOP conditions

- The bulk is not in our namespaces (report who).
- A cache change would make optional-table probes query every page (report the trade-off before implementing).

## Maintenance notes

- The free-plan KV quota is per account; any new KV-backed cache must budget writes, not just storage.
