# Plan 176: Do not query a custom host until the host list has resolved

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/query/use-chart-data.ts apps/dashboard/src/lib/query/use-table-data.ts apps/dashboard/src/lib/query/host-query-key.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S-M
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

On a hard reload with a saved database connection selected, chart/table hooks fire before the merged host list loads. With an empty host list a negative hostId is treated as a server host, so the app requests `?hostId=-1000` and gets a 400. Browser connections later gain a connection id in the query key and refetch; a database connection's key stays unchanged, so tables can stay errored until the next poll. Confidence MED: the code path is verified, the user-visible frequency depends on load timing.

## Current state

- `apps/dashboard/src/lib/query/use-chart-data.ts:136-146` and `use-table-data.ts:98-106` fetch as soon as the hook mounts.
- `apps/dashboard/src/lib/host-fetch/resolve-host-fetch.ts:46-48`:
  ```ts
  const host = findMergedHost(hosts, hostId)
  if (!host || isServerHost(host.source)) {
    ... `/api/v1/charts/${chartName}?hostId=${hostId}` ...
  ```
- `apps/dashboard/src/lib/query/host-query-key.ts:20-28` keys only on `hostConnectionKey` (undefined for a DB connection).
- `apps/dashboard/src/lib/first-run/first-run-decision.ts:78-82` can render children while hosts load (self-hosted).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Query-layer tests | `cd apps/dashboard && bun test src/lib/query --isolate` | pass |
| Typecheck | `cd apps/dashboard && pnpm run type-check` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/query/use-chart-data.ts`
- `apps/dashboard/src/lib/query/use-table-data.ts`
- `apps/dashboard/src/lib/query/host-query-key.ts` (only if the key approach is chosen)
- Their tests under `apps/dashboard/src/lib/query/`.

**Out of scope**:
- `resolve-host-fetch.ts` (its server-host fallback is correct once hosts are loaded).
- The host-loading hooks themselves.

## Git workflow

- Branch: `fix/wait-for-host-list`
- Conventional commit, e.g. `fix(query): wait for the host list before querying a custom host`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Reproduce with a key test

If a hook test harness exists (`rg --files apps/dashboard/src/lib/query | rg test`), write a test: while `hosts` is loading/empty and hostId is negative, the query is disabled (or its key changes when the host resolves). If only the key function is testable, assert that the key for a negative hostId changes once the host connection id becomes known.

**Verify**: the test fails on today's code in the way the finding describes (query attempts the 400 / key unchanged). Record the exact failure.

### Step 2: Fix

Preferred: gate the query until the host list is ready:

```ts
const { hosts, isLoading } = useMergedHosts()
...
enabled: !isLoading && ...
```

(use the actual API of the hook in this repo). If there is no readiness flag, add the connection id (or a hosts-version counter) to the query key for negative hostIds so it refetches when the list arrives. Choose ONE approach; explain the choice in the report.

**Verify**: the Step 1 test passes; `cd apps/dashboard && bun test src/lib/query --isolate` → pass.

### Step 3: Regression

**Verify**: `cd apps/dashboard && pnpm run type-check` → exit 0. Confirm no polling behavior changed (the key is stable once ready).

## Test plan

One key/readiness test that is red before and green after. Do not change existing test expectations.

## Done criteria

- [ ] No request is issued for an unresolved custom host
- [ ] The query refetches once the host list resolves
- [ ] Query-layer tests and typecheck pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- `useMergedHosts` has no loading state and no connection id is reachable (report the available surface).
- The fix changes the query key for server hosts (would refetch everything unnecessarily).

## Maintenance notes

- The key is the contract between prefetch and fetch; any new host source must participate.
