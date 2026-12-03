---
id: knowledge-index
title: Knowledge Graph Index
type: index
status: active
updated: 2026-09-27
tags:
  - knowledge-graph
  - index
---

# Knowledge Graph Index

This directory stores developer-facing notes for AI agents and contributors. They capture decisions, evidence, constraints, and workflows that survive context compaction or team handoff. These are **not** user-facing product docs (those live in `docs/content/`).

## Discovery

Agents discover knowledge in this order:
1. **`CLAUDE.md`** — session-critical rules and one-line callouts
2. **This index** — category table below, links to all notes
3. **Grep** — `grep -r "keyword" docs/knowledge/` for specific topics

## Index

| Category | Document | Type | Summary |
|----------|----------|------|---------|
| **Architecture** | [static-site-architecture.md](static-site-architecture.md) | decision | TanStack Start + Cloudflare Worker; static shell prerendered, TanStack Query client-side, `?host=0` routing |
| **Architecture** | [tsr-migration.md](tsr-migration.md) | decision | Next.js → TanStack Start migration rationale, tradeoffs, cutover (COMPLETE 2026-06-14) |
| **Architecture** | [rust-wasm-performance.md](rust-wasm-performance.md) | decision | Rust/WASM benchmark: keep object transforms in TS, WASM for byte paths |
| **Architecture** | [memory-optimization.md](memory-optimization.md) | reference | Memory optimization: pooling, memoization, cache limits, monitoring |
| **Architecture** | [frontend-perf-baseline.md](frontend-perf-baseline.md) | reference | Measured runtime baseline + profiling method; no memory leak (heap flat 55-57MB); cost is request fan-out, payload size and lazy boundaries that never defer; hook/caching/bundle rules and a known-good list |
| **Operations** | [deployment.md](deployment.md) | reference | Docker and Cloudflare Workers dual deployment guide |
| **Operations** | [install-sh-bot-fight.md](install-sh-bot-fight.md) | reference | curl install.sh 403 from Bot Fight Mode; GitHub raw workaround; `cf:allow-install-sh` |
| **Design** | [release-screenshots.md](release-screenshots.md) | reference | Release images: privacy gate, one idea per image, branded frames, `render.mjs` to 2000x1250 WebP |
| **Operations** | [worker-bundle-size.md](worker-bundle-size.md) | decision | Worker gzip ~3.20 MiB (over the 2.5/3.0 MiB budgets; gate was silent, fixed 2026-11-12); bundle breakdown; @opentelemetry/api probed = 6.5 KiB, NOT worth stubbing |
| **Operations** | [monorepo-refactor.md](monorepo-refactor.md) | decision | COMPLETE 2026-07-05 — monorepo migration record: phase table, extraction methodology, live gotchas; layout block re-verified 2026-09-30 |
| **Operations** | [ch-version-onboarding.md](ch-version-onboarding.md) | workflow | New ClickHouse release audit: binary `system.columns` diff, `EXPLAIN` every query config, one issue per broken config (`local:ch-version`) |
| **Operations** | [core-memory.md](core-memory.md) | workflow | Automation core memory: code-smell scans, dead-code rules |
| **Operations** | [issue-desk.md](issue-desk.md) | workflow | 4 herdr-desk jobs (triage / babysit / prod / improve), repo-owned playbooks, the EISDIR outage that silenced 24 fires, `name` must equal the folder |
| **Operations** | [secret-rotation.md](secret-rotation.md) | workflow | Cloudflare Workers secret rotation: redeploy after wrangler secret put |
| **Operations** | [lockfile-security.md](lockfile-security.md) | workflow | Red Dependabot Updates = unpatched advisories; audit script, targeted lockfile refresh, pnpm version and libc traps, known unfixable |
| **Operations** | [github-repo-metadata.md](github-repo-metadata.md) | workflow | Canonical GitHub repo description + topics; banned nextjs/vercel; re-check on stack/positioning change |
| **Operations** | [k8s-health-probes.md](k8s-health-probes.md) | reference | /healthz (liveness, static) vs /api/healthz (readiness, CH-gated); startupProbe; :latest stale-image incident; non-helm manifest + migration prompt |
| **Operations** | [workers-cache.md](workers-cache.md) | reference | Cloudflare Workers Cache: `[cache] enabled` per-worker; docs pages set `public, max-age=300, swr=86400` via start.ts middleware; landing/blog assets-only; dashboard/telemetry/mcp enabled-but-uncached (per-user/authed) |
| **Operations** | [cloud-hooks-worker.md](cloud-hooks-worker.md) | spec | `apps/cloud-hooks` standalone Worker (hooks.chmonitor.dev): license/sponsor checkout, Polar + Clerk webhooks, Telegram, crons |
| **Design** | [docs-seo.md](docs-seo.md) | reference | Docs SEO and answer-engine rules: title vs seoTitle, answer-first openers, FAQ headings → FAQPage JSON-LD, fact checks |
| **Operations** | [release-automation.md](release-automation.md) | workflow | release-please + release.yml: hidden refactor, Unreleased Highlights, What's new airgap snapshot, landing /changelog skips recap |
| **Operations** | [observability-sentry.md](observability-sentry.md) | spec | Sentry error tracking (OSS + Cloud): @sentry/react (browser) + @sentry/cloudflare (Worker, per-request middleware); DSN-gated off-by-default; source-map upload via SENTRY_AUTH_TOKEN |
| **Operations** | [bug-handler-email-worker.md](bug-handler-email-worker.md) | spec | apps/bug-handler: Cloudflare Email Worker turning inbound Sentry alert emails (bug@chmonitor.dev) into agent-friendly GitHub issues; fully env-configurable (address/repo/labels/assignees/token), own CI job |
| **Operations** | [billing-checkout-flow.md](billing-checkout-flow.md) | workflow | Money path: license/sponsor checkout→Polar→webhook (signature auth, monotonic guard)→D1→plan resolution; self-heals missed webhooks via Polar reconcile write-through; recovery runbook; OSS fails open to Free. The Cloud **seat** checkout sections are marked HISTORICAL (removed in #3051) |
| **Specs** | [commercial-license.md](commercial-license.md) | spec | Self-hosted host-count licenses (yearly/lifetime), honor system, optional `CHM_LICENSE_KEY` (Polar checkout id) as the operator's own purchase record — never sent in telemetry; customers wall; Polar SaaS is secondary |
| **Specs** | [ai-insights.md](ai-insights.md) | spec | AI Insights engine: collect→enrich→persist (pluggable InsightsStore: clickhouse default / d1 / postgres / agentstate / memory), cron + manual generation, stable-key dismissal, overview panel |
| **Specs** | [agent-eval.md](agent-eval.md) | spec | Live promptfoo eval vs /api/v1/agent; AnyRouter llm-rubric; PR path filter |
| **Specs** | [agent-tool-catalog.md](agent-tool-catalog.md) | spec | Agent tool catalog side table, core set, `search_tools` gate contract, the five anti-drift tests, measured schema cost |
| **Specs** | [agent-verification.md](agent-verification.md) | spec | Question bank mapped to tools/skills, offline gate, live `verify-agent` drive |
| **Specs** | [alerting-validation.md](alerting-validation.md) | workflow | `scripts/verify-alerting.ts` lever: rule SQL on a real ClickHouse under analyzer 0/1, end-to-end dispatch to every channel format, focused suites, known full-suite failures |
| **Specs** | [query-attribution.md](query-attribution.md) | spec | Query attribution carriers and rules, client coverage guard, real-ClickHouse check script, Dashboard Usage parsing |
| **Specs** | [agent-tool-gates-formal.md](agent-tool-gates-formal.md) | spec | Exhaustive tool-gate check (write safety, integrations, search honesty) and the `disabledTools` finding |
| **Specs** | [cloud-saas-mode.md](cloud-saas-mode.md) | spec | One codebase, two products: cloud-mode flag (fail-closed to OSS), read-only demo hosts for anon, welcome/setup onboarding, per-user D1 connections, connection-error classifier |
| **Specs** | [metadata-db-optional-config.md](metadata-db-optional-config.md) | spec | Audit of everything gated behind the metadata DB (all 12 alert stores are D1-only); ENV + ConfigMap path so a DB-free K8s deploy can still configure alerts; precedence rule; read-only vs writable boundary; `CHM_CONFIG_FILE` is documented in ~35 places but implemented nowhere; the `metadataDb.available` flag duplicates the canonical three-way backend resolver and is wrong in both directions |
| **Specs** | [mcp-server.md](mcp-server.md) | reference | MCP server at /api/mcp: tools, setup, security |
| **Specs** | [mcp-clerk-oauth.md](mcp-clerk-oauth.md) | reference | MCP endpoint auth postures (open / HMAC API key / Clerk OAuth); either credential accepted when both set; REST token verification runs in both Worker and Next.js runtimes |
| **Security** | [sql-validator-threat-model.md](sql-validator-threat-model.md) | decision | validateSqlQuery gates all free-form SQL; whole-query (not fragment) threat model; UNION/replace()/OR-disjunction false-positive class + corpus regression guard |
| **Development** | [api-hostid-validation.md](api-hostid-validation.md) | decision | API routes must validate hostId as non-negative integer (400); `!Number.isFinite` accepted -1/1.5 → 500-retry; 9 routes fixed + cross-route source guard |
| **Specs** | [agent-conversation-storage.md](agent-conversation-storage.md) | spec | Runtime-selected agent chat persistence backends and fallback rules |
| **Specs** | [agentstate-conversation-store.md](agentstate-conversation-store.md) | spec | AgentState backend: resolveStore priority, external_id/tag isolation, append-only upsert, AI enrichment, backend/follow-ups routes |
| **Specs** | [query-config-format.md](query-config-format.md) | spec | QueryConfig type format, versioned SQL, BackgroundBar columns |
| **Specs** | [chart-config-format.md](chart-config-format.md) | spec | Declarative chart config: the serializable subset of the chart factory, and what stays TS-only |
| **Specs** | [traffic-insights.md](traffic-insights.md) | spec | `/traffic` ingestion page: builders, smart traffic detection, measurement model; `part_log` is optional so the page degrades to an empty state |
| **Specs** | [postgres-source.md](postgres-source.md) | spec | Postgres as a monitored source alongside ClickHouse: what it adds and where it fits |
| **Specs** | [declarative-config-catalog.md](declarative-config-catalog.md) | spec | Serializable query-config catalog: CHM_CONFIG_SOURCE flag, schema→loader→catalog pipeline, rowStyle/permission/clickhouseSettings, what stays TS-only (expandable) and why |
| **Specs** | [og-images.md](og-images.md) | spec | OG/social images: dune-plate compositor (`scripts/og-builder.ts`), centered title, logo top-left or bottom-right |
| **Specs** | [cluster-topology.md](cluster-topology.md) | spec | Cluster topology SVG: layout pipeline, constant contracts, OKLCH gotcha, shared component, verification harness |
| **Specs** | [table-availability.md](table-availability.md) | spec | Sidebar muting (table availability), permission GRANT + version-mismatch errors, `toEmptyStateVariant` gotcha |
| **Development** | [component-ci-stability.md](component-ci-stability.md) | incident | Cypress component-testing lessons that still apply to the two local specs; the `component-test` CI job itself was decommissioned in #1623 |
| **Development** | [conventions.md](conventions.md) | workflow | Coding conventions, file organization, component patterns |
| **Design** | [product-design.md](product-design.md) | reference | Design system + UX conventions: OKLCH tokens, dark mode, shadcn rules, ChartCard/Container, EmptyState, graceful errors, ?host routing, file org (source of truth for the `product-design` skill) |
| **Tools** | [standalone-cli.md](standalone-cli.md) | reference | `chm`/`chmonitor` Rust CLI: live TUI, local `add`/`ls`/`use`, dashboard API, `chm doctor`, channels |
| **Development** | [pstack-validation.md](pstack-validation.md) | workflow | Project-local pstack adapter, pinned upstream skills subtree, validation inventory, CI-first feature matrix, and evidence rules |

## Graph Convention

Each note uses frontmatter for machine-readable edges:

- `id`: stable node id (matches filename without extension)
- `type`: `index`, `decision`, `incident`, `workflow`, `reference`, or `spec`
- `status`: `active` or `draft`
- `related`: other note ids (bidirectional links)
- `tags`: search and grouping hints

Body structure:

1. **Rule/Decision** — what to do
2. **Why** — constraint, past incident, or rationale
3. **How to apply** — when this kicks in
4. **Code references** — `file_path:line` where relevant

## Writing Rules

When adding a new note:

1. Pick the right category (architecture, operations, specs, development, tools)
2. Use the frontmatter convention above
3. Add a row to the index table above
4. Add `related` links to connected notes
5. If the rule is session-critical, add a one-line callout in `CLAUDE.md`

## Memory vs Knowledge

| Use Memory for | Use Knowledge for |
|----------------|-------------------|
| User profile & preferences | Rules and "always do X" instructions |
| Transient task state | Architecture decisions and rationale |
| Ephemeral preferences | Past incidents and post-mortems |
| Session-specific context | Conventions that every session needs |

Memory is per-Claude-instance and invisible to teammates. Knowledge docs are versioned, discoverable via grep, and indexed from `CLAUDE.md`.
