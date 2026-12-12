# Plan 204: Generate chmonitor/fakehouse as a faithful, differentially-tested ClickHouse mock

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result. If a "STOP conditions"
> item occurs, stop and report. The reviewer maintains `plans/README.md`; do not
> edit it.
>
> **Drift check (run first)**: `gh repo view chmonitor/fakehouse` must
> fail with "not found" (the repo does not exist yet). If it exists, STOP and
> report its URL instead of overwriting.

## Status

- **Priority**: P1 (requested)
- **Effort**: L
- **Risk**: LOW (fake data, no customer cluster)
- **Depends on**: plan 196's implementation as a seed (optional; this plan generates the full repo)
- **Category**: direction
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The hosted demo has no ClickHouse cluster. A mock that only "roughly" answers is not enough: the maintainer asked that it pass against real ClickHouse, return the same responses, support every ClickHouse version the product supports, and support all ClickHouse output formats. The only honest way to claim fidelity is a differential test harness that runs the same SQL against a real ClickHouse and against the mock, on a version matrix, and compares normalized responses. This plan generates the whole standalone repo `chmonitor/mock-clickhouse` around that harness.

## Fidelity contract (read this first)

The mock is faithful **for the corpus the dashboard actually sends**, proven by differential tests:

- **Corpus**: every versioned SQL string from `apps/dashboard/src/lib/query-config/**` plus the chart/table registry SQL and the agent tool SQL. Extract them mechanically into `corpus/queries.json` at generation time.
- **Versions**: the same matrix the monorepo audits: 23.3, 24.8, 25.8, 26.10 (CI service containers). The mock reads a requested version (`X-ClickHouse-Version` request header or `MOCK_CLICKHOUSE_VERSION`) and selects the same versioned SQL variant the dashboard would.
- **Response equality**: for each corpus query and version, run it on real ClickHouse (skipping queries whose optional tables are absent) and on the mock; compare (a) HTTP status class, (b) error code when both error, (c) the response envelope (format shape, column names/types in `meta`), and (d) row sets for deterministic queries. Where real ClickHouse cannot be made deterministic (live system counters), compare shape only and mark the query `shape-only` in the report.
- **Anything outside the corpus** is explicitly "best effort": the mock returns a documented generic answer and never claims fidelity. Unknown tables return ClickHouse error 60 with the real message shape.
- **Multi-instance cluster**: the Worker simulates a cluster of N instances (`INSTANCES`, default 3), each addressable by a path prefix (`/i/0`, `/i/1`, ...) so the dashboard's comma-separated demo host list can point several hosts at one Worker. Every instance has its own hostname, shard/replica, uptime, version and fixture state. `system.clusters` lists them; `clusterAllReplicas('main', system.X)` / `remote()` fan out and merge rows tagged with the per-instance `hostname`; an instance can be configured `down` to return a ClickHouse connection error. Cluster semantics are unit-tested; single-instance responses are differential-tested against a real server (CI provides one server per version, not a cluster).

## Current state

- `apps/mock-clickhouse` on plan 196's branch: a first-slice Worker (HTTP layer, fixtures, minimal SQL handling, JSONEachRow/JSON).
- The dashboard client is fetch-based (`packages/clickhouse-client`), the demo host is an env host in cloud mode (`docs/knowledge/cloud-saas-mode.md`), and the audit matrix already uses ClickHouse service containers (`.github/workflows/test.yml` query-config jobs).
- Existing fixture rows: `apps/dashboard/src/lib/ai/agent/__tests__/fixtures/system-tables.ts`.

## Repo to generate

```
chmonitor/fakehouse
├── README.md                 what it is, demo-only warning, fidelity contract, how to run/test/deploy
├── LICENSE                   GPL-3.0 (copy the monorepo LICENSE)
├── CONTRIBUTING.md
├── package.json / pnpm-workspace.yaml / tsconfig.json / biome.json
├── wrangler.toml             name = "fakehouse"
├── .github/workflows/ci.yml  unit + differential matrix (ClickHouse services 23.3/24.8/25.8/26.10)
├── scripts/
│   ├── extract-corpus.ts     reads a chmonitor checkout, emits corpus/queries.json
│   └── diff-report.ts       runs the differential comparison, writes a per-version table
├── corpus/queries.json       generated from the monorepo
├── src/
│   ├── index.ts              HTTP: GET/POST, ?query=, body, X-ClickHouse-User/Key/Version, response headers
│   ├── cluster.ts            instances, per-instance state, clusterAllReplicas fan-out
│   ├── sql.ts                normalize, strip comments, extract tables/columns/limit/format
│   ├── engine.ts             projection, aggregates, grouping, order, limit over fixture rows
│   ├── versions.ts           version parsing + variant selection (mirror getVersionedSql semantics)
│   ├── formats/              JSON, JSONEachRow, JSONCompact(+EachRow), TabSeparated(WithNames),
│   │                         CSV(WithNames), Values, Pretty; unknown → ClickHouse error 73
│   ├── errors.ts             ClickHouse error text/codes (60 unknown table, 47 unknown identifier, 62 syntax)
│   └── data/                 deterministic fixtures per system table
└── test/                     unit tests + differential tests (gated on CLICKHOUSE_* env)
```

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Extract corpus | `bun scripts/extract-corpus.ts --chmonitor /home/duyet/project/chmonitor` | `corpus/queries.json` |
| Unit tests | `bun test test/unit --isolate` | pass |
| Differential (needs a server) | `CLICKHOUSE_HOST=http://localhost:8123 CLICKHOUSE_USER=default bun test test/differential --isolate` | pass or a documented skip table |
| YAML parse | `bun -e "Bun.YAML.parse(await Bun.file('wrangler.toml').text())"` | n/a (toml) |
| Create repo | `gh repo create chmonitor/mock-clickhouse --public --source . --push` | repo URL |

## Scope

**In scope**: the new repo above (generated outside the monorepo, e.g.
`~/project/fakehouse`), and the GitHub repo creation.

**Out of scope**:
- Dashboard code changes.
- Removing plan 196's in-monorepo copy (a follow-up cleanup once this repo exists: `chore: move the demo mock to chmonitor/mock-clickhouse`).
- Any real credentials or outbound calls from the mock.

## Git workflow

- New repo `chmonitor/fakehouse`, default branch `main`, conventional commits, GPL-3.0.
- Do not push the monorepo branch.

## Steps

### Step 1: Generate the engine and formats

Implement `sql.ts` + `engine.ts` + `formats/` per the contract. Support:
- plain projection (`SELECT a, b, c`), `*`, `* EXCEPT (...)`, aliases,
- aggregates `count`, `sum`, `avg`, `min`, `max`, `uniq`, `any`, `groupUniqArray`,
- `GROUP BY`, `ORDER BY`, `LIMIT/OFFSET`, simple `WHERE` equality/`IN`,
- `ARRAY JOIN` as passthrough, `WITH ... AS` as a name map,
- functions used by the corpus (`formatReadableSize`, `formatReadableQuantity`, `toString`, `toFloat64`, `round`, `now`, `today`, `uptime`, `version`, `hostName`, `timezone`),
- ClickHouse type inference for `meta` (String/UInt64/Float64/DateTime/Nullable...).

**Verify**: unit tests per construct; `bun test test/unit --isolate` → pass.

### Step 2: Version support

`versions.ts` parses a version string, compares it, and picks a versioned SQL variant exactly like the dashboard's helper (`rg -n 'getVersionedSql' /home/duyet/project/chmonitor/packages/sql-builder/src`). The mock selects the variant for the requested server version before executing.

**Verify**: unit tests for 23.3/24.8/25.8/26.10 selection on a 2-variant query.

### Step 3: Fixtures

Populate `data/` for every `system.*` table the corpus touches (`rg -o 'system\\.[a-z_]+' corpus/queries.json | sort -u`). Deterministic (fixed seed), realistic types, 5-50 rows. Reuse the monorepo's agent fixtures where they exist.
A table the corpus touches but has no fixture gets a generic row + a `TODO` entry in the README's coverage table.

**Verify**: a unit test asserting every corpus table has a fixture or is listed as generic.

### Step 4: Differential harness

`test/differential/` (skipped when `CLICKHOUSE_HOST` is unset):
- For every corpus query: run on real ClickHouse and on the mock at the same version.
- Compare status class, error code, envelope (format + meta names/types) and, for deterministic queries, row sets.
- Emit a table: query id · version · result (`equal` / `shape-only` / `known-gap: reason`).
- Fail the suite on any regression from `equal`/`shape-only` to `mismatch`.

**Verify**: run it against a local ClickHouse service (CI provides one) → no `mismatch`, and the known-gap list is in the README.

### Step 5: CI with the version matrix

`.github/workflows/ci.yml`: a unit job; a differential job matrixed over the four ClickHouse versions as service containers, installing dependencies, extracting the corpus against a checkout of `chmonitor/chmonitor` (actions/checkout a sibling repo, or vendor `corpus/queries.json` in the repo so CI needs no other repo: prefer the vendored corpus, refreshed by `extract-corpus`), and uploading the diff table as an artifact.

**Verify**: `bun -e "Bun.YAML.parse(await Bun.file('.github/workflows/ci.yml').text()); console.log('ok')"` → `ok`; the workflow references each matrix version.

### Step 6: Create and push the repo

`git init -b main`, commit, then
`gh repo create chmonitor/fakehouse --public --source . --push`.

**Verify**: `gh repo view chmonitor/fakehouse --json url,visibility` → URL + PUBLIC.

### Step 7: Deploy (operator-gated)

`pnpm deploy` if Cloudflare credentials are available; else report the exact
command. Smoke: `curl -s 'https://<url>/?query=SELECT%20version()'` → a version row.

## Done criteria

- [ ] Repo exists with engine, formats, fixtures, version selection, CI matrix, README, license
- [ ] Unit tests pass; differential suite runs in CI against 4 real ClickHouse versions
- [ ] No `mismatch` at generation time; every gap is listed with a reason
- [ ] Unknown format/table return ClickHouse-shaped errors
- [ ] No outbound calls or secrets in the repo
- [ ] Deploy attempted; success or a documented credential block

## STOP conditions

- `gh repo create` is denied by org permissions (keep the local tree; report).
- The corpus cannot be extracted (the monorepo's registry shape differs from the assumption): report the real shape first.
- A differential mismatch is a real ClickHouse behavior you cannot emulate (record it as a known gap with the query id; never delete the test).
- No ClickHouse server is available for the differential run: run unit tests only and report `differential: pending server`.

## Maintenance notes

- Fidelity is defined by the corpus + differential report: extending the corpus extends the contract.
- Refresh `corpus/queries.json` when the dashboard adds a query config (`bun scripts/extract-corpus.ts`).
- The mock is demo-only: never point a real operator at it, never add outbound calls, never store credentials.
