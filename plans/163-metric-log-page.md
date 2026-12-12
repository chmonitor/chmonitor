# Plan 163: Surface a `system.metric_log` history page

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/query-config/system apps/dashboard/src/menu apps/dashboard/src/routes/\(dashboard\)`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Server metrics are live-only in the UI, so memory, connection and merge trends require leaving for Grafana, even though `system.metric_log` exists on nearly every cluster and the app already ships a `system.query_metric_log` page and reads `system.asynchronous_metric_log` for insights. The product's own docs say the history is "not yet surfaced in chmonitor" (`docs/content/guide/features/metrics.mdx:86`). This closes a stated gap with an existing pattern.

## Current state

- `docs/content/guide/features/metrics.mdx:86`: "For trending, use `system.asynchronous_metrics` or `system.metric_log` (not yet surfaced in chmonitor)."
- Existing sibling page: `apps/dashboard/src/lib/query-config/system/query-metric-log.ts`, registered in `apps/dashboard/src/lib/query-config/index.ts:127,209`, linked from `apps/dashboard/src/menu/queries.ts:121` (`/query-metric-log`), mapped in `apps/dashboard/src/lib/ai/agent/page-data-map.ts:189-193`, and given an OG entry in `apps/dashboard/src/lib/og.ts:548`.
- No QueryConfig reads `system.metric_log` (`rg -n 'system.metric_log' apps/dashboard/src/lib/query-config` → none).
- `system.metric_log` is optional on some servers (it can be disabled), so the config must be `optional: true` with `tableCheck`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Config tests | `cd apps/dashboard && bun test src/lib/query-config --isolate` | pass |
| Page sweep (if present) | `cd apps/dashboard && bun test src/routes --isolate -t 'sweep'` | pass or no matching tests |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/query-config/system/metric-log.ts` (create)
- `apps/dashboard/src/lib/query-config/index.ts` (register)
- `apps/dashboard/src/routes/(dashboard)/metric-log.tsx` (create; mirror the existing query-metric-log route file)
- `apps/dashboard/src/menu/server.ts` (one item; verify the right group)
- Menu tests that hardcode group item lists or snapshots and therefore fail when an item is added (update only the Server-group expectations): `apps/dashboard/src/components/navigation/nav-main/group-all-pages.test.tsx`, `apps/dashboard/src/lib/menu/__tests__/hub.test.ts`, `apps/dashboard/src/lib/menu/hidden-siblings.test.ts`, `apps/dashboard/src/lib/menu/workspace-presets.test.ts`
- `apps/dashboard/src/lib/ai/agent/page-data-map.ts` (optional mapping)
- `apps/dashboard/src/lib/og.ts` (one slug)

**Out of scope**:
- Chart components (reuse existing metric/table rendering).
- The insights collectors.
- `system.asynchronous_metric_log` fallback (note it as a follow-up if `metric_log` is absent).

## Git workflow

- Branch: `feat/metric-log-page`
- Conventional commit, e.g. `feat(system): add a metric_log history page`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Discover the exact sibling pattern

Run:
`rg -n 'query-metric-log' apps/dashboard/src --glob '!*.test.*'`
and open each hit (route file, menu item, OG slug, page-data-map). Mirror it
exactly; do not invent a new page layout.

**Verify**: you can name every file the sibling touches.

### Step 2: Write the QueryConfig

Create `apps/dashboard/src/lib/query-config/system/metric-log.ts` modeled on
`system/query-metric-log.ts`:

- `name: 'metric-log'`
- `optional: true`, `tableCheck: 'system.metric_log'`
- SQL (versioned if columns differ by version):
  ```sql
  SELECT
    event_time,
    metric,
    value,
    formatReadableQuantity(value) AS readable_value
  FROM system.metric_log
  WHERE event_time >= now() - INTERVAL 1 HOUR
  ORDER BY event_time DESC
  LIMIT 500
  ```
  Use the repo's time-filter helpers if the sibling does (check
  `lib/clickhouse-query.ts`).
- Columns with formatting matching the sibling's conventions.

**Verify**: `cd apps/dashboard && bun test src/lib/query-config --isolate` → pass (the suite enumerates configs; a malformed config fails).

### Step 3: Register and render

- Add it to `lib/query-config/index.ts` (import + registry entry).
- Create the route file mirroring the sibling (thin page: `Suspense` +
  `PageLayout` + `pageOgHead`).
- Add the menu item in the same group as a related server/system page.
- Add the OG slug and (optionally) the page-data map entry.

**Verify**: `cd apps/dashboard && pnpm run build` → exit 0.

### Step 4: Prove the page is reachable

If a page-sweep guard exists (`rg -n 'sweep' apps/dashboard/src/routes --glob '*.test.*'`), run it; otherwise add a one-line assertion to the query-config test that the config is registered under its name.

**Verify**: the guard passes and includes the new route.

## Test plan

- The query-config suite validates the SQL/config shape.
- The page-sweep guard (if present) renders every route, including the new one.
- Optional-table path: with `tableCheck` set, a missing `metric_log` must produce the standard empty/error state, not a 500 (the guard covers it when run without the table).

## Done criteria

- [ ] `/metric-log` renders a table of `system.metric_log` rows
- [ ] Config is `optional: true` with `tableCheck`
- [ ] Query-config tests and build pass
- [ ] No chart component changed
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- The sibling page pattern differs from the description above (then follow the live pattern and note it).
- Adding the route requires touching a generated file (`routeTree.gen.ts` is gitignored and regenerated by the build).
- The page-sweep guard fails for an unrelated route (pre-existing; report).

## Maintenance notes

- **Blocked (2026-12-10)**: `system.metric_log`'s columns differ across the audit versions. 23.3 lacks both `metric` and `value`; 26.10 renamed `metric` to `metrics` and has no `value`. The repo has no per-version schema dump for this table.
- Unblock by probing each audit version once: temporarily set the SQL to
  `SELECT throwIf(1, arrayStringConcat(groupArray(concat(name, ':', type)), ' | ')) FROM system.columns WHERE database='system' AND table='metric_log'`,
  read the column list from the CI defect line, then write a versioned `sql` array from the real names.
- If `metric_log` is commonly disabled, a follow-up can fall back to
  `system.asynchronous_metric_log` (same shape, coarser).
- Keep the interval/limit consistent with the sibling query-metric-log page.
