# Plan 196: Mock ClickHouse Worker for the public demo

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result. If a "STOP conditions"
> item occurs, stop and report. The reviewer maintains `plans/README.md`; do not
> edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/ai/agent/__tests__/fixtures/system-tables.ts apps/dashboard/.env.production`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P1 (requested feature)
- **Effort**: L (first slice: overview pages; full dashboard is multi-plan)
- **Risk**: LOW (fake read-only data, no customer cluster)
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The hosted product has no ClickHouse cluster for the public demo, so
`dash.chmonitor.dev/overview?host=0` has no data to render. Cloud mode treats
the env ClickHouse hosts as a public read-only demo (`use-merged-hosts.ts:15-74`),
and the dashboard talks to any host over the ClickHouse HTTP interface. A Worker
that speaks that interface with realistic fake rows gives the demo real-looking
pages with zero infrastructure, and doubles as a deterministic fixture server
for UI work.

## Current state (researched)

- `apps/dashboard/.env.production:18-29`: ClickHouse demo host is configured by
  env; the real topology is injected at deploy; `CHM_CLOUD_DEMO_HOSTS=demo`;
  the demo host is named `demo` so anonymous visitors never see a hostname.
- `docs/knowledge/cloud-saas-mode.md:142-216`: the demo host must resolve on
  public DNS (a tailnet name fails with Cloudflare 1016); `demo` source is just
  an env host in cloud mode; a failed demo origin shows a "Demo temporarily
  unavailable" banner (#3592).
- The client is fetch-based (`packages/clickhouse-client`), so a Worker URL is a
  valid `CLICKHOUSE_HOST`.
- Existing fixtures: `apps/dashboard/src/lib/ai/agent/__tests__/fixtures/system-tables.ts`
  (realistic rows for several system tables) and
  `apps/dashboard/src/lib/ai/advisor/__tests__/fixtures.ts`.
- App layout convention: each app is its own pnpm workspace with its own
  lockfile and `wrangler.toml` (see `apps/telemetry`).

## Design

New app `apps/mock-clickhouse`, a Cloudflare Worker implementing the ClickHouse
HTTP endpoint:

```
GET  /ping                      → "Ok."
POST / and GET /?query=<sql>     → ClickHouse response
Headers in:  X-ClickHouse-User / X-ClickHouse-Key (accepted, not trusted)
Headers out: X-ClickHouse-Server-Display-Name, X-ClickHouse-Version,
             X-ClickHouse-Exception-Code on errors
Formats:     JSONEachRow (default), JSON (metadata envelope), TabSeparated (min)
```

Pipeline for a query:

1. **Normalize** whitespace and strip the attribution comment
   (`/* ... */` / `-- ...`) the dashboard prepends.
2. **Special queries**: `version()`, `uptime()`, `timezone()`, `SELECT 1`,
   `system.one` → single-row answers (fake version `25.8.1.1`).
3. **Table extraction**: find every `system.<name>` referenced (FROM/JOIN/
   subqueries). Unknown table → ClickHouse error 60 (`UNKNOWN_TABLE`) unless a
   generic fallback table is configured.
4. **Rows**: fetch fixture rows for each table from `src/data/<table>.ts`
   (generators, deterministic, seeded by a constant so every request is
   stable). Reuse the agent fixtures verbatim where they exist.
5. **Projection/aggregation** (minimal evaluator): support
   `count()`, `count(*)`, `sum(x)`, `avg(x)`, `min(x)`, `max(x)`, `uniq(x)`,
   `any(x)`, `groupUniqArray`, plus plain column lists and `LIMIT n`. Everything
   else → return the fixture rows projected to the aliases that exist, with a
   `null` for unknown expressions (never a 500).
6. **`INSERT INTO ...`** (the app writes nothing to ClickHouse, but query_log
   inserts may arrive): accept and return an empty 200.

Auth: if `MOCK_CH_KEY` is set, require `X-ClickHouse-Key` to match; otherwise
open. It serves only fake data, and it must never make outbound requests.

## Scope

**In scope** (create):
- `apps/mock-clickhouse/package.json`, `pnpm-workspace.yaml`, `tsconfig.json`,
  `wrangler.toml`, `README.md`
- `apps/mock-clickhouse/src/index.ts` (HTTP layer)
- `apps/mock-clickhouse/src/sql.ts` (normalize, tables, projection, aggregates)
- `apps/mock-clickhouse/src/data/*.ts` (fixtures by table)
- `apps/mock-clickhouse/src/format.ts` (JSONEachRow / JSON)
- Tests for `sql.ts`, `format.ts`, and a set of golden queries taken from
  `apps/dashboard/src/lib/query-config/` (copy the SQL strings into the test;
  do not import the dashboard).

**Out of scope**:
- Changing the dashboard app or its env (the deployment wiring is Step 5 and is
  operator-gated).
- A real SQL engine, mutations, writes, auth beyond `MOCK_CH_KEY`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Tests | `cd apps/mock-clickhouse && bun test src/ --isolate` | pass |
| Typecheck | `cd apps/mock-clickhouse && pnpm exec tsc --noEmit` | exit 0 |
| Dev smoke | `cd apps/mock-clickhouse && pnpm dev` then `curl -s 'http://localhost:8787/?query=SELECT%20version()'` | a version row |

## Git workflow

- Branch: `feat/mock-clickhouse-worker`
- Conventional commit: `feat(mock-clickhouse): serve the demo with fake ClickHouse data`
- No push, no PR.

## Steps

### Step 1: Scaffold the app

Mirror `apps/telemetry` (package.json scripts `dev`/`deploy`/`test`,
`wrangler.toml` with `name = "mock-clickhouse"`, `main = "src/index.ts"`,
compatibility date, no bindings). `pnpm-workspace.yaml` with no `packages:`.
`tsconfig.json` extending nothing (own strict config) and `types: ["@cloudflare/workers-types"]`.

**Verify**: `cd apps/mock-clickhouse && pnpm install && pnpm exec tsc --noEmit` → exit 0.

### Step 2: Fixtures

Create `src/data/` with generators for at least the tables the Overview page
reads: `processes`, `query_log`, `metrics`, `asynchronous_metrics`, `events`,
`merges`, `mutations`, `replicas`, `parts`, `tables`, `columns`, `databases`,
`disks`, `settings`, `clusters`, `errors`, `zookeeper` (optional).
Copy realistic rows from the dashboard's agent fixtures where available and
write plausible generators otherwise (hostname `demo`, user `demo`, recent
timestamps relative to `Date.now()`, bounded row counts 5-50).

**Verify**: a unit test asserts every generator is deterministic (same seed → same rows), non-empty, and has the column names its table really exposes (a fixture local interface).

### Step 3: The SQL layer

Implement `handleQuery(sql: string): { rows: Array<Record<string, unknown>>, error?: { code: number; message: string } }` per the pipeline above. Keep it pure (no I/O) and well-tested.

**Verify**: tests for `version()`, `SELECT 1`, an unknown table (error 60), `count()` over a table, `max(x)` where x exists, a plain `SELECT a, b FROM system.tables LIMIT 5` (projection + limit), `group by` passthrough (returns fixture rows), and an INSERT no-op.

### Step 4: HTTP layer + formats

`src/index.ts` parses the URL's `query` and the POST body (bound the body to 256 KB), reads `FORMAT <name>` from the SQL tail (default JSONEachRow), applies `handleQuery`, and sets the ClickHouse headers. Errors return HTTP 500 with `X-ClickHouse-Exception-Code` and the ClickHouse error text shape `Code: 60. DB::Exception: ...`.

**Verify**: tests for GET and POST, format selection, oversized body (413), and the error shape. A golden set of 5 real SQL strings lifted from `apps/dashboard/src/lib/query-config/` runs without throwing and returns non-empty rows for known tables.

### Step 5: Deployment (wiring is a separate concern)

`wrangler.toml` deploys the Worker. Deploying it does NOT change the demo until the dashboard's demo env host points at it:

- To render the demo, `CLICKHOUSE_HOST` for the `demo` host must be the deployed Worker URL (`https://mock-clickhouse.<subdomain>.workers.dev` or a custom route).
- `.env.production` currently holds placeholders and the real topology is injected at deploy from secrets (`apps/dashboard/.env.production:18-24`); so the final switch is an operator step: set the demo host URL in the deploy environment and redeploy the dashboard.

**Verify**: `cd apps/mock-clickhouse && pnpm deploy` succeeds if Cloudflare credentials are available; otherwise record `blocked: no deploy credentials` and hand the exact command to the operator. Then:
`curl -s 'https://<deployed-url>/?query=SELECT%20version()'` → a version row.

## Test plan

- Engine: the cases above plus one golden query per overview chart config.
- HTTP: GET/POST/format/error/oversize.
- Determinism: two calls return identical rows.

## Done criteria

- [ ] `bun test src/ --isolate` passes in the new app
- [ ] `tsc --noEmit` exits 0
- [ ] The Worker answers `version()` and an overview-page query with plausible rows
- [ ] No outbound fetch anywhere in the app (`rg -n 'fetch\(' apps/mock-clickhouse/src` → none)
- [ ] Deploy attempted; success or a documented credential block

## STOP conditions

- `wrangler deploy` has no credentials: stop after the tests, report the exact command for the operator.
- The client requires a part of the ClickHouse protocol beyond what a 200 + JSONEachRow body needs (e.g. a specific header or query param): implement the minimum it actually requires and document it.
- A golden query needs a system table whose real schema you cannot approximate: return a generic fallback row and list it in the README.

## Maintenance notes

- This is a demo fixture server: never point a real operator at it, never add outbound calls, and keep the fixtures deterministic.
- Extending to more pages = adding table generators and golden queries, not changing the engine.
- The dashboard's demo-unavailable banner (#3592) is the failure mode if the Worker is down: it is fine to see it while the mock is not deployed.
