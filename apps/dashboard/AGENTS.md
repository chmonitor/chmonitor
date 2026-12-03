# apps/dashboard — agent context (app internals)

`CLAUDE.md` in this folder is a stub that includes this file — edit **this** file only.

This is the **primary dashboard app** — a TanStack Start application (React 19 +
Vite + `@cloudflare/vite-plugin`) that replaced the legacy Next.js app in v0.3.
It connects to ClickHouse instances and renders real-time monitoring views.

This file documents the **app-internal layout and patterns**. For repo-wide
conventions (commit style, cloud-vs-OSS mode, deploy, testing, ClickHouse
version compatibility, the knowledge graph), read the **root
[`../../AGENTS.md`](../../AGENTS.md)** first, and see **[`../../docs/PRD.md`](../../docs/PRD.md)**
(§10.2) for the product/architecture spec. Package name: `dashboard`; package
manager is `pnpm` (`pnpm@10.18.0`). This app installs in isolation — its own
`pnpm-lock.yaml` + `pnpm-workspace.yaml` (which pulls in `../../packages/*`), NOT
a member of the repo-root workspace. `bun` remains only as the test runner
(`bun test`) and for executing `.ts` scripts (e.g. `scripts/build-node-ci.ts`).

## Directory map (`src/`)

```
src/
  router.tsx            TanStack Router instance
  start.ts              TanStack Start server entry
  routes/               file-based routes (see below)
  components/           UI (data-table, charts, host, layout, assistant-ui, …)
  lib/                  data layer, query configs, AI agent, cloud mode, utils
  hooks/                app-level React hooks (use-mobile, use-layout-view)
  db/                   D1 / persistence helpers
  types/                shared types (query-config.ts, charts.ts, column-format.ts, …)
  menu.ts               navigation menu configuration
  styles.css            Tailwind v4 entry
```

### Routes — `src/routes/`

- **Dashboard pages** live under `src/routes/(dashboard)/` as file-based routes
  (e.g. `merges.tsx`, `overview.tsx`, `mutations.tsx`, plus nested groups like
  `queries/`, `keeper/`, `logs/`, `clusters/`). There are 60+ page routes.
- **API routes** live under `src/routes/api/` (`health.ts`, `mcp.ts`,
  `version.ts`, `cron/`, `v1/`, …).
- `__root.tsx`, `index.tsx`, `sign-in.tsx`, `sign-up.tsx`, and `healthz.ts` sit
  at the routes root.
- **Multi-host routing** uses the `?host=0` query param (index into the
  comma-separated `CLICKHOUSE_*` env lists).

Most monitoring pages are thin: they import a `QueryConfig` and hand it to a
shared `PageLayout` (`components/layout/query-page/`), wrapped in `<Suspense>`
with a `PageSkeleton`. Example (`routes/(dashboard)/merges.tsx`):

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { Suspense } from 'react'
import { PageLayout } from '@/components/layout/query-page'
import { PageSkeleton } from '@/components/skeletons'
import { pageOgHead } from '@/lib/og'
import { mergesConfig } from '@/lib/query-config/merges/merges'

function MergesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PageLayout queryConfig={mergesConfig} />
    </Suspense>
  )
}

export const Route = createFileRoute('/(dashboard)/merges')({
  component: MergesPage,
  head: () => pageOgHead('merges'),
})
```

### Data layer — `src/lib/`

- **`lib/clickhouse-helpers.ts`** — `fetchDataWithHost(...)` is the app entry
  point for running a query. It validates/normalizes `hostId` and delegates to
  `fetchData` from the workspace client `@chm/clickhouse-client`. **`hostId` is
  required** for any query (defaults to host `0`); never drop it.
- **`lib/clickhouse-query.ts`** — query-building helpers (`buildTimeFilter`,
  `applyInterval`, `withQueryParams`, `fillStep`, …).
- **Client hooks** — server-state is fetched with TanStack Query hooks:
  - `lib/swr/` — host/config/data hooks (`use-hosts`, `use-host`,
    `use-host-status`, `use-merged-hosts`, `api-fetch`, …).
    `use-merged-hosts.ts` implements cloud demo-host tagging (see root AGENTS.md
    "cloud mode").
  - `lib/hooks/` — feature hooks (agent, MCP config, user connections, settings,
    performance, keyboard shortcut, …).
- **`lib/table-validator.ts` + `lib/table-existence-cache.ts`** — guard optional
  system tables (`system.backup_log`, `system.error_log`, `system.zookeeper`, …)
  via `optional: true` / `tableCheck` on a `QueryConfig`.

### Query configs — `src/lib/query-config/`

Each data view is a `QueryConfig` (type in **`src/types/query-config.ts`**;
runtime types re-exported from `lib/query-config/types.ts`). Configs are grouped
by domain (`merges/`, `queries/`, `tables/`, `system/`, `logs/`, `keeper/`,
`security/`, `explorer/`, `anomaly/`, `more/`, plus a `declarative/` catalog) and
registered centrally in **`lib/query-config/index.ts`**. A config carries the
SQL (a string or a versioned `{ since, sql }[]` array — see the root AGENTS.md
ClickHouse-version section), column formatting, sorting/filtering, and row
actions.

### Components — `src/components/`

- **`components/data-table/`** — the table system: `column-defs/`, `cells/`,
  `formatters/`, `sorting-fns.ts`, filters, pagination, row-expand, toolbar.
  Synthetic column ids `__expand`, `select`, `action` are non-data columns.
- **`components/charts/`** — chart system. `chart-container.tsx`,
  `chart-card-styles.ts`, `chart-error.tsx`, `chart-stale-indicator.tsx`,
  `chart-registry.tsx`, plus per-domain chart folders (`merge/`, `query/`,
  `logs/`, `query-performance/`, `primitives/`, `factory/`). Follow the
  graceful-error / stale-indicator pattern documented in the root AGENTS.md.
- **`components/host/`** — host switcher and first-run/welcome state
  (`host-switcher.tsx`, `first-run-empty-state.tsx`).
- **`components/assistant-ui/`** — the AI chat thread UI (message stats footer,
  dialogs).
- Base shadcn/ui primitives are in **`components/ui/`** — **never edit these
  directly** (see root AGENTS.md); style at the usage site or via a wrapper.

### AI agent — `src/lib/ai/agent/`

Built on the **Vercel AI SDK** (not LangGraph). `clickhouse-agent.ts` is the
runner; prompts in `prompts/`; the skill registry/loader in `skills/` (the
skills themselves live at repo-root `.agents/skills/`); MCP glue in `mcp/`.

Tools are assembled by **`tools/index.ts`** (`createAllTools`). It composes 27
tool modules exposing 45 tools total (36 by default; the 3 destructive
`control-tools` are passed in by the caller, decided by
`resolveControlToolsEnabled()` in `lib/ai/agent/control-tools-gate.ts` (on for
self-hosted, off in cloud, `AGENT_ENABLE_CONTROL_TOOLS` overrides), the 4
cross-source `postgres-*-tools` and the PeerDB `peerdb-tools` module are passed
in as `integrations` by the agent route, decided by
`resolveIntegrationToolsEnabled()` in `lib/ai/agent/integration-tools-gate.ts`:
on when configured and reachable, `CHM_FEATURE_POSTGRES_SOURCE` /
`CHM_FEATURE_PEERDB_AGENT` = `true` forces on, `false` is a kill switch, off for
anonymous cloud visitors; the probe result is pinned per conversation).

**`tools/catalog.ts` is the per-tool source of truth**, not the `index.ts`
docblock: `TOOL_CATALOG` holds each tool's `category`, a routing `summary`,
search `keywords`, and its `core` marker. Descriptions are read off the live tool
definition at call time, so there is one source per fact.
`__tests__/tool-catalog.test.ts` fails when a tool has no catalog entry or an
entry has no tool, and asserts the core/long-tail partition. When you add a
tool, add its catalog row in the same change and update the tool-count assertion
in `tools/tool-docs-sync.test.ts` (it also pins the tool counts quoted in `ai-agent.mdx`, `capabilities.mdx` and this file).

| Module | Tools |
|--------|-------|
| `schema-tools` | `query`, `list_databases`, `list_tables`, `get_table_schema`, `explore_table_schema` |
| `query-tools` | `get_running_queries`, `get_slow_queries`, `list_slow_query_patterns`, `get_failed_queries`, `explain_query`, `estimate_query_cost` |
| `health-tools` | `get_metrics`, `get_disk_usage` |
| `storage-tools` | `get_table_parts`, `forecast_disk_capacity`, `suggest_ttl_adjustment`, `estimate_mutation_impact` |
| `replication-tools` | `get_replication_status` |
| `merge-tools` | `get_merge_status` |
| `plan-tools` | `update_plan` |
| `catalog-tools` | `search_tools` (always available; bound to the post-gate tool map so it never advertises a tool that is not callable) |
| `skill-tools` | `load_skill` |
| `reference-query-tools` | `find_reference_query` |
| `ask-user-tools` | `ask_user` |
| `visualization-tools` | `query_and_visualize` |
| `insight-tools` | `explain_anomaly_score` |
| `report-tools` | `generate_cluster_report` |
| `advisor-tools` | `get_optimization_recommendations`, `get_tuning_suggestions` |
| `usage-tools` | `get_usage_findings` |
| `detached-parts-tools` | `get_detached_parts_triage` |
| `mv-designer-tools` | `recommend_materialized_view` |
| `dashboard-tools` | `suggest_dashboard` |
| `page-data-tools` | `get_page_data` |
| `docs-lookup-tools` | `explain_clickhouse_symbol` |
| `optimization-plan-tools` | `build_optimization_plan` |
| `control-tools` (gated) | `kill_query`, `optimize_table`, `kill_mutation` |
| `postgres-query-tools` (gated) | `run_postgres_select_query`, `list_postgres_slow_query_patterns` |
| `postgres-health-tools` (gated) | `get_postgres_metrics` |
| `postgres-table-tools` (gated) | `get_postgres_table_stats` |
| `peerdb-tools` (gated) | `get_peerdb_mirror_status`, `get_peerdb_metrics` |

`helpers.ts` and `sql-analysis.ts` are shared helpers, not tool modules. `catalog.ts`
is the declarative tool catalog (no `createXTools()` factory) that
`catalog-tools.ts` reads. The
design is a deliberately lean set of primitives — anything not covered is done
with the `query` tool plus a `load_skill` recipe, or found first with
`search_tools`. **Keep the user-facing docs at
`../../docs/content/guide/ai-agent.mdx` in sync** whenever you add/rename/remove
a tool, skill, or agent env var.

## How to add …

### … a dashboard route
1. Add `src/routes/(dashboard)/<name>.tsx` exporting a `Route` via
   `createFileRoute('/(dashboard)/<name>')`.
2. For a standard table view, create/point to a `QueryConfig` and render
   `<PageLayout queryConfig={...} />` inside `<Suspense fallback={<PageSkeleton />}>`.
3. Add an OG head with `pageOgHead('<name>')` and wire navigation in `src/menu.ts`.

### … a query config
1. Add the config under the matching `src/lib/query-config/<domain>/` folder,
   typed as `QueryConfig` (from `@/types/query-config`).
2. Use a versioned `sql: [{ since, sql }]` array if columns differ across
   ClickHouse versions; mark `optional: true` + `tableCheck` for optional tables.
3. Register/export it via `lib/query-config/index.ts` and reference it from the
   route.

### … a chart
1. Add the chart component under `src/components/charts/` (or a domain
   subfolder), consuming data via a TanStack Query hook.
2. Use `ChartContainer` / `ChartCard` and the graceful-error + stale-indicator
   pattern (`useChartData` → `staleError` / `hasData`); register it where the
   page's chart strip is assembled.

### … an agent tool
1. Add or extend a module in `src/lib/ai/agent/tools/` returning a
   `dynamicTool({...})` map, and wire it into `tools/index.ts`.
2. Update `../../docs/content/guide/ai-agent.mdx` in the same change.

## Verification

Run `pnpm run build` (Vite build + `tsc --noEmit`) after changes; `pnpm run lint`
for Biome. See the root AGENTS.md for the full test/deploy commands.
