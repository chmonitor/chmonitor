---
id: advisor-recommendation-lifecycle
title: Advisor Recommendation Lifecycle
type: spec
status: draft
updated: 2026-12-10
tags:
  - advisor
  - findings
  - recommendations
  - lifecycle
  - optimization-plan
  - d1
related:
  - ai-insights
  - product-design
  - mcp-server
---

# Advisor Recommendation Lifecycle

Design note for giving advisor recommendations an identity and an outcome
state. This is a **spike**: nothing here is persisted or executed yet. The one
piece of code shipped with it is the pure identity function
`recommendationKey` in
`apps/dashboard/src/lib/findings/recommendation-key.ts` (tested in
`recommendation-key.test.ts`).

## Current state

- `apps/dashboard/src/lib/findings/findings-store.ts` writes findings to an
  app-owned ClickHouse MergeTree on the **monitored** cluster: columns
  `event_time, host_id, severity, category, source, title, detail, metric,
  value`, ordered by `event_time`, with a 30-day TTL. There is no id, no
  status and no outcome column, and the table is append-only.
- The advisor already emits `verifySql` and `rollbackSql` per optimization
  plan item (`lib/ai/advisor/optimization-plan/items.ts`,
  `optimization-plan/markdown.ts`).
- `routes/api/v1/advisor/history.ts` is a `system.query_log` picker for the
  advisor input, not a history of advisor runs.
- No migration under `apps/dashboard/src/db/conversations-migrations/`
  mentions advisor, recommendation or outcome.

## 1. Stable identity

**Recommendation**: key a recommendation by
`host + category + normalized title + normalized detail`, hashed:

```
rec:<hostId>:<fnv1a(hostId \0 category \0 normalizedTitle \0 normalizedDetail)>
```

Normalization (`recommendationKey`): trim and collapse whitespace, lowercase
the category, replace duration literals (`5s`, `250 ms`, `2 hours`) with `#`,
then any remaining numeric literal (`42.5%`, `12`, `1,234`) with `#`.

Why this shape:

- It survives reruns whose text only changed numbers ("12 GiB" → "15 GiB"),
  which is the common case for a re-derived recommendation.
- It needs no dependency and is synchronous. `crypto.subtle.digest` is async,
  and the only sha256 helper in the app (`lib/telemetry/instance-ping.ts`) is
  async, so WebCrypto cannot serve a synchronous key function. FNV-1a is
  already the repo's local hash idiom (three leaf modules use it).
- `#` placeholders (rather than deletion) preserve token boundaries, so
  "100 rows" and "rows" stay distinct.

Known limits, to fix in the build plan:

- **Numeric collision**: two recommendations that differ only by a number
  ("Drop table t1" vs "Drop table t2") collapse into one identity. Tests pin
  this as a documented trade-off.
- **Template drift**: rewording the same recommendation fragments its history.
- **Weak target**: text is a proxy for *what the recommendation is about*.
  Add a structured target to the identity (`targetKind` such as
  `table | projection | setting | query_pattern`, `targetId` such as
  `db.table`, and the source finding's `metric`) and treat the text hash as a
  fallback for recommendations that have no target.
- **Host index is not a global id**: `hostId` is an index into
  `CLICKHOUSE_HOST` or into a user's connections. In cloud mode it is not
  unique across users. The stored key must be scoped by
  `(owner, connection)`; the connection's stable id, not the index, belongs in
  the hash input once the store exists.

Normalization is a contract: once keys are stored, changing it fragments
history. Version the key (`key_version` column) instead of silently
reinterpreting old rows.

## 2. State model

**Recommendation**: a small explicit state machine with one writer per
transition.

```
(advisor run discovers)        → open
open        → applied          (user, after running the DDL)
open        → dismissed        (user, with a reason)
applied     → verified         (verifier: verify SQL expected outcome + metric improved)
applied     → regressed        (verifier: condition still present)
verified    → regressed        (verifier, on a later check)
regressed   → open             (next advisor run re-proposes it; outcome_json keeps history)
dismissed   → open             (only an explicit user action, or dismissal expiry)
open/applied → expired         (not seen for N days, or dismissal TTL elapsed)
```

Who sets what:

- **Advisor run**: upserts `open` rows and refreshes `first_seen` /
  `last_seen`. It never overwrites a user decision (`applied`, `dismissed`) or
  a verified outcome; it may move `regressed` back to `open`.
- **User**: `applied` / `dismissed`, through an authenticated route with write
  permission.
- **Verifier**: `verified` / `regressed` from the stored Verify SQL, run
  read-only. `applied` alone must never render as "fixed".

Expiry:

- `open` / `dismissed`: expire 90 days after `last_seen` (dismissal also
  suppresses re-proposal for that window).
- `applied`: keep until verified, regressed or the host is removed.
- `verified` / `regressed`: these are the hit-rate record and outlive the
  30-day findings TTL; keep until the connection is deleted (export is the
  answer to "forever", not silent deletion).
- A verify that cannot run (host down, read-only user, timeout) records
  `unknown` and does not change state.

## 3. Storage

**Recommendation**: a new D1 table, not an extension of findings.

```
advisor_recommendations(
  id             TEXT PRIMARY KEY,
  owner_id       TEXT NOT NULL,        -- user/org in cloud; a single local id in OSS
  connection_id  TEXT NOT NULL,        -- stable connection identity, not the host index
  host_id        INTEGER NOT NULL,     -- display index at last run
  key            TEXT NOT NULL,
  key_version    INTEGER NOT NULL DEFAULT 1,
  category       TEXT NOT NULL,
  title          TEXT NOT NULL,
  detail         TEXT NOT NULL DEFAULT '',
  state          TEXT NOT NULL DEFAULT 'open',
  first_seen     TEXT NOT NULL,
  last_seen      TEXT NOT NULL,
  applied_at     TEXT,
  outcome_json   TEXT,                -- before/after verify evidence, verdict, dismissal reason
  UNIQUE (owner_id, connection_id, key)
)
```

Why not extend findings:

- Findings live on the monitored cluster. In the common self-hosted case that
  is the operator's cluster, but in cloud it is a read-only customer cluster:
  writing lifecycle state there violates "no writes to customer clusters", and
  a read-only monitoring user cannot update rows anyway.
- MergeTree is append-only: state changes would be a stream of superseding
  rows, and every read would need a latest-row join.
- 30-day TTL is right for transient signals and wrong for outcomes: a verified
  win is the data the weekly report needs months later.

Why D1 over KV:

- Hit-rate and history are relational questions (per host, per week, per
  category), and D1 gives unique keys, transactions and SQL for free.
- Alert state and acks already live in D1 stores, so this matches the existing
  metadata plane. KV is only worth it as a hot cache if the advisor page gets
  read-heavy.
- Findings stay the evidence source; `outcome_json` copies the source
  `metric` / `value` rather than referencing a TTL'd row.

## 4. Re-check

**Recommendation**: re-run the stored `verifySql` read-only and record the
before/after estimate.

- **Read-only, single statement**: reuse the findings-store pattern
  `fetchData({ query, hostId, clickhouse_settings: { readonly: '1' } })`.
  Accept one `SELECT` / `EXPLAIN` / `WITH` statement only; reject multiple
  statements (semicolon after stripping comments and string literals) and any
  DDL/DML keyword. `hostId` stays required.
- **Never-DDL invariant**: the verifier never applies `ddl` or `rollbackSql`.
  Applying a change stays a human action (or the separately gated control
  tools, which are off in cloud). The verifier only reads.
- **Before/after**: store
  `{ before: { value, at, sql }, after: { value, at, sql }, delta, verdict }`
  in `outcome_json`. "Before" is captured when the item is applied (best
  effort: the last advisor evidence), "after" when the verify runs.
- **Bounds**: set `max_execution_time` and `max_result_rows`, cap how many
  verifies run per tick, and run on demand or from cron. A verify that errors
  is `unknown`, not `regressed`; only a successful query with an unmet
  expected predicate is `regressed`.
- Verify SQL without an explicit expected predicate cannot decide a verdict:
  require `expected` (e.g. `enabled = 1`) alongside the SQL, or fall back to
  comparing the metric against its pre-apply value.

## 5. Surfacing

**Recommendation**:

- **Optimization plan**: one badge per item (`open`, `applied`, `verified`,
  `regressed`; dismissed items hidden behind a filter), plus a per-item
  history line (`first seen`, `last seen`, last outcome). Never label
  `applied` as fixed.
- **Advisor page**: a "Recommendations" tab backed by the lifecycle store
  next to the existing query-log picker (the picker stays as input). This is
  what the current "history" route is mistaken for.
- **Weekly report**: hit-rate = `verified / (verified + regressed)`, shown
  with the raw counts (`3 of 4 verified`) so a 1-sample week cannot read as
  100%, split per host and overall, plus the top verified wins.
- Follow `product-design` conventions for badges, empty states and the error
  path; a store that is unavailable degrades to the current advisor view.

## Open questions for the build plan

1. **Migration**: which D1 migration number, and is there a backfill? (Likely
   none: start the lifecycle store empty and let runs populate it.)
2. **Ownership and auth**: route guards for state writes, RBAC for who may
   mark applied/dismissed, and how cloud user/connection scoping is enforced
   (the key alone is not tenant-safe).
3. **Identity v2**: adding the structured target and `key_version`, and
   whether old text-only keys are migrated or kept as a legacy namespace.
4. **UI**: which components/routes, badge design, empty state, and the
   advisor-page tab.
5. **Retention**: how long verified outcomes live, and whether the weekly
   report snapshots them so deletion is safe.
6. **Verifier scheduling**: cron vs on-demand, concurrency caps, and whether
   the monitored cluster's user is read-only (it must still work).
7. **Producer dedup**: one collector must own "finding → recommendation" or
   the same recommendation is inserted once per finding per run.
8. **Agent exposure**: whether the agent reads lifecycle state through
   `get_optimization_recommendations` or a new tool.

## Maintenance notes

- The key is a public contract once stored: changing the normalization later
  fragments history. Bump `key_version` instead.
- The never-DDL invariant is the load-bearing safety rule: any "auto-fix"
  feature must not be smuggled into the verifier.
