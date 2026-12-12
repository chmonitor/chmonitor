# Plans — cloud plan-benefits parity & follow-ups

This directory holds implementation plans for making the cloud (SaaS) **plan
benefits real, consistent, and tested**, plus the Round-2 audit fixes and the
Round-3 feature backlog.

## North-star goal

> Every benefit a plan advertises in `@chm/pricing` is (a) rendered identically
> on the landing pricing page and the in-app billing page, and (b) actually
> enforced at runtime — or explicitly, visibly marked "not yet enforced" with a
> tracking test. No advertised benefit is silently unenforced; no surface drifts
> from the canonical source.

"Fail loud" applies: if a benefit can't be enforced yet, the plan says so and a
test asserts the *current* contract so a future change can't regress it quietly.

## How this queue works

Treat this table as the **work queue**. A plan is available when its row is
`⏳ TODO` and every plan it depends on is `✅ DONE`. Dependency edges and the
per-wave kickoff prompts live in [OVERNIGHT-SWARM.md](OVERNIGHT-SWARM.md); the
strategy + per-plan specs live in [ROADMAP-2026H2.md](ROADMAP-2026H2.md).

Legend: **✅ DONE** merged to `main` · **🔶 HELD** PR open, needs a human
decision (see reason) · **⏳ TODO** not started.

## Round 1 — initial plans (01–03)

| # | Plan | Type | Risk | Status |
|---|------|------|------|--------|
| 01 | [allow-private-hosts.md](01-allow-private-hosts.md) | feature (self-host) | low | ✅ DONE · PR [#2038](https://github.com/chmonitor/chmonitor/pull/2038) |
| 02 | [plan-benefits-parity.md](02-plan-benefits-parity.md) | correctness + tests | medium | ✅ DONE · PR [#2038](https://github.com/chmonitor/chmonitor/pull/2038) |
| 03 | [blog-stat-strip.md](03-blog-stat-strip.md) | copy | trivial | ✅ DONE · PR [#2038](https://github.com/chmonitor/chmonitor/pull/2038) |

Reconciled 2026-12-09 at `3e7e48dda`: `CHM_ALLOW_PRIVATE_HOSTS` is wired in
`apps/dashboard/src/lib/browser-connections/host-url.ts` (forced off in cloud),
`lib/billing/plan-enforcement.ts` is the live advertised⟺enforced registry, and
the blog stat strip is now a plain sentence.

## Round 2 — audit fixes (04–13): all merged ✅

Security / correctness / perf fixes surfaced by the code audit. Each shipped as
its own squash-merged PR (code only; the spec files are archived here).

| # | Plan | Status | PR |
|---|------|--------|----|
| 04 | [conversation-upsert-idor.md](04-conversation-upsert-idor.md) — scope upsert to owner (cross-tenant IDOR) | ✅ DONE | [#2203](https://github.com/chmonitor/chmonitor/pull/2203) |
| 05 | [health-webhook-auth-gate.md](05-health-webhook-auth-gate.md) — write-auth on the SSRF proxy | ✅ DONE | [#2204](https://github.com/chmonitor/chmonitor/pull/2204) |
| 06 | [alert-commit-after-delivery.md](06-alert-commit-after-delivery.md) — dedup state after delivery | ✅ DONE | [#2205](https://github.com/chmonitor/chmonitor/pull/2205) |
| 07 | [parallel-connection-chart-queries.md](07-parallel-connection-chart-queries.md) — parallel chart queries | ✅ DONE | [#2206](https://github.com/chmonitor/chmonitor/pull/2206) |
| 08 | [retention-prune-characterization-tests.md](08-retention-prune-characterization-tests.md) — cron prune tests | ✅ DONE | [#2207](https://github.com/chmonitor/chmonitor/pull/2207) |
| 09 | [management-ddl-injection.md](09-management-ddl-injection.md) — escape/validate RBAC DDL | ✅ DONE | [#2208](https://github.com/chmonitor/chmonitor/pull/2208) |
| 10 | [data-table-body-render-key.md](10-data-table-body-render-key.md) — cheap render key | ✅ DONE | [#2209](https://github.com/chmonitor/chmonitor/pull/2209) |
| 11 | [clerk-webhook-handler-tests.md](11-clerk-webhook-handler-tests.md) — seat-enforcement tests | ✅ DONE | [#2210](https://github.com/chmonitor/chmonitor/pull/2210) |
| 12 | [ai-agent-doc-tool-sync.md](12-ai-agent-doc-tool-sync.md) — docs↔tools sync + anti-drift test | ✅ DONE | [#2211](https://github.com/chmonitor/chmonitor/pull/2211) |
| 13 | [ssrf-guard-ipv6-pinning-tests.md](13-ssrf-guard-ipv6-pinning-tests.md) — IPv6 + DNS-pinning tests | ✅ DONE | [#2202](https://github.com/chmonitor/chmonitor/pull/2202) |

Supporting infra PRs: [#2212](https://github.com/chmonitor/chmonitor/pull/2212)
(biome format drift) and
[#2220](https://github.com/chmonitor/chmonitor/pull/2220) (break the plan-48
baseline import cycle + clear round-3 format drift).

## Round 3 — feature backlog (14–70)

### Merged ✅ (51)

| # | Plan | PR |
|---|------|----|
| 14 | [wire-ai-overage-spend-metering.md](14-wire-ai-overage-spend-metering.md) | [#2213](https://github.com/chmonitor/chmonitor/pull/2213) |
| 17 | checkout↔webhook recovery runbook | [#2229](https://github.com/chmonitor/chmonitor/pull/2229) |
| 22 | [audit-log-export.md](22-audit-log-export.md) | [#2232](https://github.com/chmonitor/chmonitor/pull/2232) |
| 27 | [alert-history-audit-log.md](27-alert-history-audit-log.md) | [#2231](https://github.com/chmonitor/chmonitor/pull/2231) |
| 35 | [prometheus-metrics-exporter.md](35-prometheus-metrics-exporter.md) | [#2215](https://github.com/chmonitor/chmonitor/pull/2215) |
| 36 | [inbound-event-bus-queues.md](36-inbound-event-bus-queues.md) | [#2236](https://github.com/chmonitor/chmonitor/pull/2236) |
| 44 | [webhook-event-bus-outbound.md](44-webhook-event-bus-outbound.md) | [#2235](https://github.com/chmonitor/chmonitor/pull/2235) |
| 45 | [github-deploy-correlation.md](45-github-deploy-correlation.md) | [#2238](https://github.com/chmonitor/chmonitor/pull/2238) |
| 46 | [query-advisor-engine.md](46-query-advisor-engine.md) | [#2234](https://github.com/chmonitor/chmonitor/pull/2234) |
| 47 | [mv-projection-designer.md](47-mv-projection-designer.md) | [#2237](https://github.com/chmonitor/chmonitor/pull/2237) |
| 48 | [statistical-anomaly-baselines.md](48-statistical-anomaly-baselines.md) | [#2217](https://github.com/chmonitor/chmonitor/pull/2217) |
| 49 | [query-cost-estimator.md](49-query-cost-estimator.md) | [#2233](https://github.com/chmonitor/chmonitor/pull/2233) |
| 50 | [capacity-forecast-ttl-advisor.md](50-capacity-forecast-ttl-advisor.md) | [#2222](https://github.com/chmonitor/chmonitor/pull/2222) |
| 51 | [agent-eval-golden-tests.md](51-agent-eval-golden-tests.md) | [#2216](https://github.com/chmonitor/chmonitor/pull/2216) |
| 53 | [activate-declarative-queries.md](53-activate-declarative-queries.md) | [#2214](https://github.com/chmonitor/chmonitor/pull/2214) |
| 54 | [query-config-pack-registry.md](54-query-config-pack-registry.md) | [#2230](https://github.com/chmonitor/chmonitor/pull/2230) |
| 55 | [self-hosted-local-config-override.md](55-self-hosted-local-config-override.md) | [#2221](https://github.com/chmonitor/chmonitor/pull/2221) |
| 56 | [dashboard-d1-persistence-sharing.md](56-dashboard-d1-persistence-sharing.md) | [#2224](https://github.com/chmonitor/chmonitor/pull/2224) |
| 60 | [landing-hero-wedge-refresh.md](60-landing-hero-wedge-refresh.md) | [#2241](https://github.com/chmonitor/chmonitor/pull/2241) |
| 62 | [product-analytics-funnel.md](62-product-analytics-funnel.md) | [#2219](https://github.com/chmonitor/chmonitor/pull/2219) |
| 64 | [seo-use-case-landing-pages.md](64-seo-use-case-landing-pages.md) | [#2239](https://github.com/chmonitor/chmonitor/pull/2239) |
| 68 | github-star-social-proof | [#2228](https://github.com/chmonitor/chmonitor/pull/2228) |
| 69 | [og-images-seo-meta-audit.md](69-og-images-seo-meta-audit.md) | [#2223](https://github.com/chmonitor/chmonitor/pull/2223) |
| 70 | [landing-perf-lighthouse.md](70-landing-perf-lighthouse.md) | [#2226](https://github.com/chmonitor/chmonitor/pull/2226) |
| 31 | [compound-alert-rules.md](31-compound-alert-rules.md) | [#2249](https://github.com/chmonitor/chmonitor/pull/2249) |
| 52 | [proactive-weekly-health-report.md](52-proactive-weekly-health-report.md) — styled self-contained HTML narrative | [#2253](https://github.com/chmonitor/chmonitor/pull/2253) |
| 58 | [declarative-chart-schema.md](58-declarative-chart-schema.md) | [#2256](https://github.com/chmonitor/chmonitor/pull/2256) |
| 61 | [feature-sections-advisor-alerts-refresh.md](61-feature-sections-advisor-alerts-refresh.md) | [#2251](https://github.com/chmonitor/chmonitor/pull/2251) |
| 63 | [comparison-pages-vs-competitors.md](63-comparison-pages-vs-competitors.md) | [#2247](https://github.com/chmonitor/chmonitor/pull/2247) |
| 67 | [docs-blog-content-engine.md](67-docs-blog-content-engine.md) | [#2250](https://github.com/chmonitor/chmonitor/pull/2250) |
| 15 | [upgrade-paywall-modal.md](15-upgrade-paywall-modal.md) | [#2273](https://github.com/chmonitor/chmonitor/pull/2273) — later removed from the dashboard with Polar UI (#3051); money path is landing + `apps/cloud-hooks` |
| 18 | [per-host-overage-billing.md](18-per-host-overage-billing.md) | [#2289](https://github.com/chmonitor/chmonitor/pull/2289) |
| 19 | [downgrade-protection.md](19-downgrade-protection.md) | [#2291](https://github.com/chmonitor/chmonitor/pull/2291) |
| 20 | [seat-cap-invite-time-gate.md](20-seat-cap-invite-time-gate.md) | [#2290](https://github.com/chmonitor/chmonitor/pull/2290) |
| 25 | [email-alert-adapter.md](25-email-alert-adapter.md) | [#2218](https://github.com/chmonitor/chmonitor/pull/2218) |
| 26 | [opsgenie-adapter.md](26-opsgenie-adapter.md) | [#2248](https://github.com/chmonitor/chmonitor/pull/2248) |
| 28 | [maintenance-windows-suppression.md](28-maintenance-windows-suppression.md) | [#2254](https://github.com/chmonitor/chmonitor/pull/2254) |
| 29 | [alert-ack-manual-resolution.md](29-alert-ack-manual-resolution.md) | [#2258](https://github.com/chmonitor/chmonitor/pull/2258) |
| 30 | [per-rule-alert-routing.md](30-per-rule-alert-routing.md) | [#2269](https://github.com/chmonitor/chmonitor/pull/2269) |
| 32 | [custom-alert-rule-builder.md](32-custom-alert-rule-builder.md) | [#2257](https://github.com/chmonitor/chmonitor/pull/2257) |
| 33 | [remediation-action-links.md](33-remediation-action-links.md) | [#2255](https://github.com/chmonitor/chmonitor/pull/2255) |
| 34 | [pagerduty-escalation-oncall.md](34-pagerduty-escalation-oncall.md) | [#2281](https://github.com/chmonitor/chmonitor/pull/2281) |
| 37 | [slack-app-native-oauth.md](37-slack-app-native-oauth.md) | [#2275](https://github.com/chmonitor/chmonitor/pull/2275) |
| 39 | [otel-trace-export.md](39-otel-trace-export.md) | [#2243](https://github.com/chmonitor/chmonitor/pull/2243) |
| 41 | [clickhouse-cloud-connect-wizard.md](41-clickhouse-cloud-connect-wizard.md) | [#2240](https://github.com/chmonitor/chmonitor/pull/2240) |
| 43 | [mcp-custom-server-registry.md](43-mcp-custom-server-registry.md) | [#2271](https://github.com/chmonitor/chmonitor/pull/2271) |
| 57 | [custom-dashboard-builder-grid.md](57-custom-dashboard-builder-grid.md) | [#2265](https://github.com/chmonitor/chmonitor/pull/2265) |
| 59 | [ai-generated-dashboards.md](59-ai-generated-dashboards.md) | [#2280](https://github.com/chmonitor/chmonitor/pull/2280) |
| 66 | [onboarding-sample-cluster-preset.md](66-onboarding-sample-cluster-preset.md) | [#2225](https://github.com/chmonitor/chmonitor/pull/2225) |

Supporting infra: [#2242](https://github.com/chmonitor/chmonitor/pull/2242) bumped
CI's `bun-version` 1.3.13→1.3.14 for the `unit-tests` coverage-writer crash
(`WriteFailed`); [#2246](https://github.com/chmonitor/chmonitor/pull/2246) then
fixed the real root cause of the related `cloudflare:workers` pre-push-hook
failures with a global `bun test` preload; [#2252](https://github.com/chmonitor/chmonitor/pull/2252)
bumped remaining stray bun pins. `unit-tests` is a required merge check (PR
[#2527](https://github.com/chmonitor/chmonitor/pull/2527), merged 2026-07-10);
the known non-required check is `e2e-test` (`e2e-test-tsr` and `component-test`
were deleted in June 2026 and no longer exist).

**Note:** a separate long-running autonomous swarm (see `~/.claude` memory
`chmonitor-swarm-ci-operating-context`) also works this backlog concurrently —
some merges above may originate from it rather than an interactive session.

Reconciled 2026-09-04 against GitHub: every Round-3 PR listed as held/conflicting
above actually merged in July 2026. Dashboard Polar checkout/paywall was later
removed (#3051); Cloud money path is landing + `apps/cloud-hooks`.

### Held 🔶 (1)

| # | Plan | PR | Why it's held |
|---|------|----|---------------|
| 42 | Kafka consumer control | [#2259](https://github.com/chmonitor/chmonitor/pull/2259) (closed) | **Design-level block.** Broker-admin operations aren't implementable within the current architecture as specced — needs a redesign, not a go/no-go call. |

### Not started ⏳ (6) — product decision or epic toolchain

Not appropriate for blind autonomous execution. Re-checked 2026-12-09 at
`3e7e48dda` — every blocker below still holds:

- **Enterprise 21, 23–24** — prefer Clerk enterprise connections over a bespoke SAML stack. Product decision required: [21 sso-saml-enterprise](21-sso-saml-enterprise.md), [23 rbac-roles-enterprise](23-rbac-roles-enterprise.md), [24 enterprise-multi-org-pooling](24-enterprise-multi-org-pooling.md).
- **Integrations 38, 40** — new packages/toolchains: [38 grafana-datasource-plugin](38-grafana-datasource-plugin.md), [40 terraform-provider](40-terraform-provider.md).
- **Growth 65** — [65 live-demo-embedded](65-live-demo-embedded.md) still needs a publish-safe read-only ClickHouse with broad `system.*` grants (plan 66 shipped a limited onboarding preset instead).

Plan 16 (billing-usage-dashboard-card) was overtaken by the dashboard no-billing
cut (#3051). Usage read API remains at `GET /api/v1/billing/usage` for the AI
quota chip; there is no in-app billing page to hang a Polar usage card on.

## Round 4 — deep audit findings (71–102)

Generated by the improve skill on 2026-07-10 at commit `070f5fe0a` (8 parallel
category audits: correctness, security, perf, UI/charts/tables, content/landing,
tests, tech-debt/deps, routing/business-logic; every finding vetted against the
code before planning). Each plan is self-contained for a zero-context executor.
GitHub issue per plan (links below). Execute in numeric order unless the
Depends column says otherwise; 75 (test gate) should land before the test plans
it protects (76–78, 95).

| # | Plan | Category | Priority | Effort | Depends on | Status |
|---|------|----------|----------|--------|------------|--------|
| 71 | [cloud-demo-host-guard-coverage](71-cloud-demo-host-guard-coverage.md) | security | P1 | M | — | ✅ DONE · [#2488](https://github.com/chmonitor/chmonitor/issues/2488) |
| 72 | [prefetch-query-key-alignment](72-prefetch-query-key-alignment.md) | bug | P1 | S | — | ✅ DONE · shared `chartQueryKey`/`tableQueryKey` in `apps/dashboard/src/lib/swr/prefetch.ts` · [#2489](https://github.com/chmonitor/chmonitor/issues/2489) |
| 73 | [table-result-row-cap](73-table-result-row-cap.md) | perf | P1 | M | — | ✅ DONE · `max_result_rows` cap in `apps/dashboard/src/lib/api/query-executor.ts` · [#2490](https://github.com/chmonitor/chmonitor/issues/2490) |
| 74 | [host-id-validation-unification](74-host-id-validation-unification.md) | bug | P1 | S | — | ✅ DONE · [#2491](https://github.com/chmonitor/chmonitor/issues/2491) |
| 75 | [required-unit-tests-check](75-required-unit-tests-check.md) | dx | P1 | S | — | ✅ DONE · PR [#2527](https://github.com/chmonitor/chmonitor/pull/2527) merged 2026-07-10 · [#2492](https://github.com/chmonitor/chmonitor/issues/2492) |
| 76 | [billing-resolution-tests](76-billing-resolution-tests.md) | tests | P1 | M | — | ✅ DONE · [#2493](https://github.com/chmonitor/chmonitor/issues/2493) |
| 77 | [deploy-env-projection-tests](77-deploy-env-projection-tests.md) | tests | P1 | S | — | ✅ DONE · [#2494](https://github.com/chmonitor/chmonitor/issues/2494) |
| 78 | [constant-time-auth-dedupe](78-constant-time-auth-dedupe.md) | security | P1 | S | — | ✅ DONE · [#2495](https://github.com/chmonitor/chmonitor/issues/2495) |
| 79 | [menu-link-search-params](79-menu-link-search-params.md) | bug | P2 | S | — | ✅ DONE · [#2496](https://github.com/chmonitor/chmonitor/issues/2496) |
| 80 | [background-bar-companions](80-background-bar-companions.md) | bug | P2 | S | — | ✅ DONE · [#2497](https://github.com/chmonitor/chmonitor/issues/2497) |
| 81 | [tooltip-breakdown-fixes](81-tooltip-breakdown-fixes.md) | bug | P2 | S | — | ✅ DONE · [#2498](https://github.com/chmonitor/chmonitor/issues/2498) |
| 82 | [data-table-utility-columns-sorting](82-data-table-utility-columns-sorting.md) | bug | P2 | S | — | ✅ DONE · [#2499](https://github.com/chmonitor/chmonitor/issues/2499) |
| 83 | [fleet-wide-rate-limiting](83-fleet-wide-rate-limiting.md) | security | P2 | M | — | ✅ DONE · [#2500](https://github.com/chmonitor/chmonitor/issues/2500) (closes #2467) |
| 84 | [sanitize-500-error-responses](84-sanitize-500-error-responses.md) | security | P2 | S | — | ✅ DONE · [#2501](https://github.com/chmonitor/chmonitor/issues/2501) |
| 85 | [bug-handler-fail-closed-senders](85-bug-handler-fail-closed-senders.md) | security | P2 | S | — | ✅ DONE · [#2502](https://github.com/chmonitor/chmonitor/issues/2502) |
| 86 | [telemetry-event-insert-bounds](86-telemetry-event-insert-bounds.md) | security | P3 | S | — | ✅ DONE · `MAX_BODY_BYTES` + hex64 validation in `apps/telemetry/src/index.ts` · [#2503](https://github.com/chmonitor/chmonitor/issues/2503) |
| 87 | [browser-connection-store-fixes](87-browser-connection-store-fixes.md) | bug | P2 | M | — | ✅ DONE · [#2504](https://github.com/chmonitor/chmonitor/issues/2504) |
| 88 | [optional-table-probe-transient-errors](88-optional-table-probe-transient-errors.md) | bug | P2 | S | — | ✅ DONE · [#2505](https://github.com/chmonitor/chmonitor/issues/2505) |
| 89 | [lazy-markdown-imports](89-lazy-markdown-imports.md) | perf | P2 | S | — | ✅ DONE · lazy `react-markdown` in `apps/dashboard/src/components/data-table/formatters/advanced-formatters.tsx` · [#2506](https://github.com/chmonitor/chmonitor/issues/2506) |
| 90 | [landing-blog-image-optimization](90-landing-blog-image-optimization.md) | perf | P2 | M | — | ✅ DONE · [#2507](https://github.com/chmonitor/chmonitor/issues/2507) |
| 91 | [readme-docs-link-fixes](91-readme-docs-link-fixes.md) | docs | P1 | S | — | ✅ DONE · [#2508](https://github.com/chmonitor/chmonitor/issues/2508) |
| 92 | [blog-og-duplicate-post](92-blog-og-duplicate-post.md) | docs/SEO | P2 | S | — | ✅ DONE · [#2509](https://github.com/chmonitor/chmonitor/issues/2509) |
| 93 | [landing-copy-consistency](93-landing-copy-consistency.md) | docs | P2 | S | — | ✅ DONE · [#2510](https://github.com/chmonitor/chmonitor/issues/2510) |
| 94 | [toolchain-version-alignment](94-toolchain-version-alignment.md) | dx | P2 | S | — | ✅ DONE · [#2511](https://github.com/chmonitor/chmonitor/issues/2511) |
| 95 | [platform-adapter-tests](95-platform-adapter-tests.md) | tests | P2 | S | — | ✅ DONE · [#2512](https://github.com/chmonitor/chmonitor/issues/2512) |
| 96 | [opennext-context-replacement-spike](96-opennext-context-replacement-spike.md) | migration | P3 | M | 95 | ✅ DONE · [#2513](https://github.com/chmonitor/chmonitor/issues/2513) |
| 97 | [billing-cycle-metering-alignment](97-billing-cycle-metering-alignment.md) | business-logic | P2 | M | 76 (soft) | ✅ DONE · [#2514](https://github.com/chmonitor/chmonitor/issues/2514) |
| 98 | [cloud-mode-runtime-consistency](98-cloud-mode-runtime-consistency.md) | investigate | P3 | S–M | — | ✅ DONE · build-time contract + `detectCloudModeMismatch` guard in `/api/healthz` · [#2515](https://github.com/chmonitor/chmonitor/issues/2515) |
| 99 | [seat-precheck-pending-invites](99-seat-precheck-pending-invites.md) | business-logic | P3 | S | — | ✅ DONE · [#2516](https://github.com/chmonitor/chmonitor/issues/2516) |
| 100 | [ai-usage-reservation-release](100-ai-usage-reservation-release.md) | investigate | P3 | S | — | ✅ DONE · [#2517](https://github.com/chmonitor/chmonitor/issues/2517) |
| 101 | [chart-color-token-hygiene](101-chart-color-token-hygiene.md) | tech-debt | P3 | M | — | ✅ DONE · [#2518](https://github.com/chmonitor/chmonitor/issues/2518) |
| 102 | [render-perf-cleanups](102-render-perf-cleanups.md) | perf | P3 | S | 72 | ✅ DONE · [#2519](https://github.com/chmonitor/chmonitor/issues/2519) |

### Round-4 dependency notes

- 75 (make unit-tests a required check) landed in PR #2527 — unit-tests is now
  required alongside `dashboard`.
- 102 depends on 72 (both touch the chart/table queryKey code).
- 96 depends on 95 (adapter contract tests pin the API the spike must preserve).
- 71 and 84 both touch API route error paths — mergeable independently, but
  rebase whichever lands second.

### Round-4 findings considered and rejected

- **format-* helper consolidation** (~12 fragmented `lib/format-*` modules):
  real fragmentation, but M effort for cognitive cleanup only; existing
  implementations are individually tested. Not worth a plan now.
- **react-markdown vs streamdown consolidation**: split is defensible
  (streaming vs static); noted as an investigate-follow-up inside plan 89, not
  its own plan.
- **`query-config/index.ts` / `menu.ts` god-file concerns**: checked — cleanly
  structured declarative data, not debt.
- **axios/undici at repo root**: transitive security override pins, not
  duplicate HTTP clients.
- **Committed `.env*` values**: only intentionally-public identifiers (Sentry
  DSN, PostHog key, Polar product ids); secrets properly gitignored.
- **Concurrent org host-add overage under-count**: latent only while Polar
  overage billing is unwired; revisit inside plans/18.
- **`/v1/summary` double-WHERE 500** and **insight NaN guards**: already
  tracked as issues #2466 / #2469 — not re-planned.

## Round 5 — audit findings (104–129)

Generated by the improve skill on 2026-08-26 at commit `34113ac`. GitHub issue
per plan (links below). Plan 119 extends plan 78 (constant-time auth dedupe);
plan 120 supersedes plan 84 (sanitize 500 error responses).

| # | Plan | Category | Priority | Effort | Depends on | Status |
|---|------|----------|----------|--------|------------|--------|
| 104 | [pnpm overrides migration](104-pnpm-settings-migration.md) | deps | P1 | M | — | ✅ DONE · [#3300](https://github.com/chmonitor/chmonitor/issues/3300) |
| 105 | [cloud-hooks in unit-tests CI](105-cloud-hooks-ci-gate.md) | dx | P2 | S | — | ✅ DONE · [#3301](https://github.com/chmonitor/chmonitor/issues/3301) |
| 106 | [cloud-hooks Telegram HTML escape](106-cloud-hooks-telegram-escape.md) | security | P2 | S | — | ✅ DONE · [#3302](https://github.com/chmonitor/chmonitor/issues/3302) |
| 107 | [license-wall Polar verify](107-license-endpoints-verification.md) | business-logic | P2 | M | — | ✅ DONE · [#3303](https://github.com/chmonitor/chmonitor/issues/3303) |
| 108 | [device-code rate limit](108-device-code-rate-limit.md) | security | P2 | M | — | ✅ DONE · [#3330](https://github.com/chmonitor/chmonitor/issues/3330) |
| 109 | [batch insights chart fetches](109-insights-chart-batching.md) | perf | P2 | M | — | ✅ DONE · [#3304](https://github.com/chmonitor/chmonitor/issues/3304) |
| 110 | [parallelize advisor engines](110-advisor-parallel-roundtrips.md) | perf | P2 | M | — | ✅ DONE · [#3305](https://github.com/chmonitor/chmonitor/issues/3305) |
| 111 | [lazy-load react-markdown shell](111-lazy-markdown-shell.md) | perf | P2 | S | — | ✅ DONE · [#3306](https://github.com/chmonitor/chmonitor/issues/3306) |
| 112 | [delete orphaned billing UI](112-billing-dead-code-removal.md) | tech-debt | P3 | S | — | ✅ DONE · [#3307](https://github.com/chmonitor/chmonitor/issues/3307) |
| 113 | [consolidate Polar reverse map](113-polar-reverse-map-consolidation.md) | refactor | P3 | S | — | ✅ DONE · [#3308](https://github.com/chmonitor/chmonitor/issues/3308) |
| 114 | [parallelize insights-collector probes](114-insights-collector-parallelism.md) | perf | P2 | M | — | ✅ DONE · [#3309](https://github.com/chmonitor/chmonitor/issues/3309) |
| 115 | [API-key issuance route tests](115-api-key-route-tests.md) | tests | P2 | M | — | ✅ DONE · [#3310](https://github.com/chmonitor/chmonitor/issues/3310) |
| 116 | [alert-routing CRUD tests](116-health-routes-tests.md) | tests | P2 | M | — | ✅ DONE · [#3311](https://github.com/chmonitor/chmonitor/issues/3311) |
| 117 | [page-render sweep coverage](117-page-sweep-guard.md) | tests | P2 | L | — | ✅ DONE · [#3312](https://github.com/chmonitor/chmonitor/issues/3312) |
| 118 | [cron-trigger header-only auth](118-cron-secret-header-only.md) | security | P2 | S | — | ✅ DONE · [#3313](https://github.com/chmonitor/chmonitor/issues/3313) |
| 119 | [constant-time comparator helper](119-constant-time-comparator-dedupe.md) | security | P2 | S | 78 | ✅ DONE · extends 78 · [#3314](https://github.com/chmonitor/chmonitor/issues/3314) |
| 120 | [sanitize query-route errors](120-sanitize-upstream-errors.md) | security | P2 | M | 84 | ✅ DONE · supersedes 84 · [#3315](https://github.com/chmonitor/chmonitor/issues/3315) |
| 121 | [pnpm audit override floors](121-deps-audit-fixes.md) | deps | P1 | S–M | 104 | ✅ DONE · [#3316](https://github.com/chmonitor/chmonitor/issues/3316) |
| 122 | [DX/docs drift batch](122-docs-and-config-fixes.md) | dx | P2 | M | — | ✅ DONE · [#3317](https://github.com/chmonitor/chmonitor/issues/3317) |
| 123 | [CI concurrency + cache hygiene](123-ci-workflow-hygiene.md) | dx | P3 | S–M | — | ✅ DONE · [#3318](https://github.com/chmonitor/chmonitor/issues/3318) |
| 124 | advisor findings in weekly report | feature | P3 | M | — | ✅ DONE · [#3319](https://github.com/chmonitor/chmonitor/issues/3319) |
| 125 | schema/settings diff tests | tests | P2 | M | — | ✅ DONE · [#3320](https://github.com/chmonitor/chmonitor/issues/3320) |
| 126 | cloud-hooks billing-deps tests | tests | P2 | M | — | ✅ DONE · [#3321](https://github.com/chmonitor/chmonitor/issues/3321) |
| 127 | agents/models route tests | tests | P2 | M | — | ✅ DONE · [#3322](https://github.com/chmonitor/chmonitor/issues/3322) |
| 128 | Rust CLI keyring plaintext purge | security | P2 | M | — | ✅ DONE · [#3323](https://github.com/chmonitor/chmonitor/issues/3323) |
| 129 | plans ledger reconciliation | dx | P3 | S | — | ✅ DONE · [#3324](https://github.com/chmonitor/chmonitor/issues/3324) |

Also from the same audit batch (plan 139): outage state carry-forward in
`apps/cloud-hooks` — ✅ DONE · [#3335](https://github.com/chmonitor/chmonitor/issues/3335).

Plan files 124–129 and 139 are referenced above but are not present in this
directory (verified 2026-12-09: no trace in `git log --all`). They were executed
by the parallel swarm; the rows above remain the ledger of record.

## Unindexed follow-ups

| # | Plan | Status | Why |
|---|------|--------|-----|
| 103 | [cloud-hooks-worker.md](103-cloud-hooks-worker.md) | 🔶 HELD | Phases 1–2 shipped (`packages/billing-webhook-core`, `apps/cloud-hooks`). The Polar endpoint cutover from `apps/dashboard/src/routes/api/v1/webhooks/polar.ts` to `hooks.chmonitor.dev` is operator-driven (docs/knowledge/cloud-hooks-worker.md § cutover). |

## Round 6 — deep audit 2026-12-09 (140–)

Generated by the improve skill on 2026-12-09 at commit `3e7e48dda` (deep audit).
Every finding was re-verified against the code by the advisor before planning.
Numbering starts at 140 because 124–139 are already referenced in earlier
rounds.

| # | Plan | Category | Priority | Effort | Depends on | Status |
|---|------|----------|----------|--------|------------|--------|
| 140 | [real-root-scripts.md](140-real-root-scripts.md) | dx | P1 | M | — | ✅ DONE · PR [#4460](https://github.com/chmonitor/chmonitor/pull/4460) |
| 141 | [source-install-docs.md](141-source-install-docs.md) | docs | P1 | S | 140 | 🔄 IN PROGRESS · PR [#4493](https://github.com/chmonitor/chmonitor/pull/4493) |
| 142 | [type-check-coverage.md](142-type-check-coverage.md) | dx | P1 | M | 158 | 🔄 IN PROGRESS · PR [#4499](https://github.com/chmonitor/chmonitor/pull/4499) |
| 143 | [app-version-single-source.md](143-app-version-single-source.md) | bug | P2 | S | — | ✅ DONE · PR [#4461](https://github.com/chmonitor/chmonitor/pull/4461) |
| 144 | [docs-test-script-parity.md](144-docs-test-script-parity.md) | tests | P2 | S | — | ✅ DONE · PR [#4465](https://github.com/chmonitor/chmonitor/pull/4465) |
| 145 | [bundle-size-budget-docs.md](145-bundle-size-budget-docs.md) | docs | P2 | S | — | ✅ DONE · PR [#4466](https://github.com/chmonitor/chmonitor/pull/4466) |
| 146 | [bug-handler-structured-logs.md](146-bug-handler-structured-logs.md) | dx | P2 | S | — | ✅ DONE · PR [#4469](https://github.com/chmonitor/chmonitor/pull/4469) |
| 147 | [path-filter-nonrequired-workflows.md](147-path-filter-nonrequired-workflows.md) | dx | P2 | S | — | ✅ DONE · PR [#4468](https://github.com/chmonitor/chmonitor/pull/4468) |
| 148 | [workspace-comment-drift.md](148-workspace-comment-drift.md) | docs | P3 | S | — | 🔄 IN PROGRESS · PR [#4473](https://github.com/chmonitor/chmonitor/pull/4473) |
| 149 | [package-publish-metadata.md](149-package-publish-metadata.md) | tech-debt | P3 | M | — | 🔄 IN PROGRESS · PR [#4492](https://github.com/chmonitor/chmonitor/pull/4492) |
| 150 | [sql-builder-mock-leak.md](150-sql-builder-mock-leak.md) | tests | P1 | S-M | 152 shares the area | 🔄 IN PROGRESS · PR [#4464](https://github.com/chmonitor/chmonitor/pull/4464) |
| 151 | [polar-webhook-signature-tests.md](151-polar-webhook-signature-tests.md) | tests | P1 | S | — | ✅ DONE · PR [#4462](https://github.com/chmonitor/chmonitor/pull/4462) |
| 152 | [sql-validator-fail-loud.md](152-sql-validator-fail-loud.md) | tests | P1 | S | — | ✅ DONE · PR [#4463](https://github.com/chmonitor/chmonitor/pull/4463) |
| 153 | [agent-golden-fail-closed.md](153-agent-golden-fail-closed.md) | tests | P1 | S | — | 🔄 IN PROGRESS · PR [#4497](https://github.com/chmonitor/chmonitor/pull/4497) |
| 154 | [run-orphaned-script-tests.md](154-run-orphaned-script-tests.md) | tests | P2 | S | — | ✅ DONE · PR [#4470](https://github.com/chmonitor/chmonitor/pull/4470) |
| 155 | [mcp-registry-crypto-tests.md](155-mcp-registry-crypto-tests.md) | tests | P2 | S | — | ✅ DONE · PR [#4467](https://github.com/chmonitor/chmonitor/pull/4467) |
| 156 | [ci-telemetry-landing-tests.md](156-ci-telemetry-landing-tests.md) | tests | P2 | S | — | 🔄 IN PROGRESS · PR [#4475](https://github.com/chmonitor/chmonitor/pull/4475) |
| 157 | [real-d1-migrations-in-tests.md](157-real-d1-migrations-in-tests.md) | tests | P2 | M | — | 🔄 IN PROGRESS · PR [#4474](https://github.com/chmonitor/chmonitor/pull/4474) |
| 158 | [package-typecheck-baseline.md](158-package-typecheck-baseline.md) | dx | P1 | L | unblocks 142 | 🔄 IN PROGRESS · PR [#4495](https://github.com/chmonitor/chmonitor/pull/4495) |
| 159 | [encrypt-alerting-secrets.md](159-encrypt-alerting-secrets.md) | security | P1 | M | — | 🔄 IN PROGRESS · PR [#4478](https://github.com/chmonitor/chmonitor/pull/4478) |
| 160 | [agent-untrusted-tool-output.md](160-agent-untrusted-tool-output.md) | security | P2 | M | — | ⏳ TODO |
| 161 | [pin-actions-to-sha.md](161-pin-actions-to-sha.md) | security | P2 | M | — | 🔄 IN PROGRESS · PR [#4472](https://github.com/chmonitor/chmonitor/pull/4472) |
| 162 | [bind-session-token-owner.md](162-bind-session-token-owner.md) | security | P1 | S | — | 🔄 IN PROGRESS |
| 163 | [metric-log-page.md](163-metric-log-page.md) | direction | P2 | S | 26.10 schema probe | ❌ REJECTED · PR [#4479](https://github.com/chmonitor/chmonitor/pull/4479) closed: `system.metric_log` is a wide per-version schema (CurrentMetric_*/ProfileEvent_*; metric/value belong to asynchronous_metric_log), so the page premise was wrong |
| 164 | [past-reports-browser.md](164-past-reports-browser.md) | direction | P2 | S-M | — | 🔄 IN PROGRESS · PR [#4477](https://github.com/chmonitor/chmonitor/pull/4477) |
| 165 | [api-key-lifecycle-spike.md](165-api-key-lifecycle-spike.md) | direction | P2 | M | follow-up build plan after maintainer decision | 🔄 IN PROGRESS · PR [#4486](https://github.com/chmonitor/chmonitor/pull/4486) |
| 166 | [dashboard-sharing-roundtrip.md](166-dashboard-sharing-roundtrip.md) | direction | P2 | M | — | 🔄 IN PROGRESS · PR [#4490](https://github.com/chmonitor/chmonitor/pull/4490) |
| 167 | [advisor-recommendation-lifecycle.md](167-advisor-recommendation-lifecycle.md) | direction | P2 | M | — | 🔄 IN PROGRESS · PR [#4489](https://github.com/chmonitor/chmonitor/pull/4489) |
| 168 | [query-pack-authoring.md](168-query-pack-authoring.md) | direction | P2 | M | — | 🔄 IN PROGRESS · PR [#4491](https://github.com/chmonitor/chmonitor/pull/4491) |
| 169 | [ntfy-report-title-header.md](169-ntfy-report-title-header.md) | bug | P1 | S | — | 🔄 IN PROGRESS · PR [#4476](https://github.com/chmonitor/chmonitor/pull/4476) |
| 170 | [cloud-hooks-outage-logger.md](170-cloud-hooks-outage-logger.md) | bug | P2 | S | — | 🔄 IN PROGRESS · PR [#4481](https://github.com/chmonitor/chmonitor/pull/4481) |
| 171 | [observability-nul-byte.md](171-observability-nul-byte.md) | bug | P2 | S | — | 🔄 IN PROGRESS · PR [#4480](https://github.com/chmonitor/chmonitor/pull/4480) |
| 172 | [issue-cursor-delivered.md](172-issue-cursor-delivered.md) | bug | P2 | S | — | 🔄 IN PROGRESS · PR [#4482](https://github.com/chmonitor/chmonitor/pull/4482) |
| 173 | [cli-credential-file-modes.md](173-cli-credential-file-modes.md) | security | P2 | S | — | 🔄 IN PROGRESS · PR [#4483](https://github.com/chmonitor/chmonitor/pull/4483) |
| 174 | [sweep-master-switch.md](174-sweep-master-switch.md) | bug (investigate) | P2 | S-M | — | 🔄 IN PROGRESS · PR [#4487](https://github.com/chmonitor/chmonitor/pull/4487) |
| 175 | [digest-atomic-claim.md](175-digest-atomic-claim.md) | bug | P2 | S-M | — | 🔄 IN PROGRESS · PR [#4488](https://github.com/chmonitor/chmonitor/pull/4488) |
| 176 | [wait-for-host-list.md](176-wait-for-host-list.md) | bug | P2 | S-M | — | 🔄 IN PROGRESS · PR [#4485](https://github.com/chmonitor/chmonitor/pull/4485) |
| 177 | [session-owner-remaining-callers.md](177-session-owner-remaining-callers.md) | security | P2 | S | 162 | 🔄 IN PROGRESS · PR [#4496](https://github.com/chmonitor/chmonitor/pull/4496) |
| 178 | [sync-mock-helper.md](178-sync-mock-helper.md) | tests | P1 | S | supersedes 150's helper | ✅ DONE · pushed onto PR [#4464](https://github.com/chmonitor/chmonitor/pull/4464) |
| 179 | [mock-contract-blocked-branches.md](179-mock-contract-blocked-branches.md) | tests | P1 | S | 150, 162 | ✅ DONE · pushed onto PRs [#4464](https://github.com/chmonitor/chmonitor/pull/4464) and [#4471](https://github.com/chmonitor/chmonitor/pull/4471) |
| 180 | [dashboard-lockfile-refresh.md](180-dashboard-lockfile-refresh.md) | dx | P1 | S | 158 | 🔄 IN PROGRESS |
| 181 | [exclude-test-utils-from-build.md](181-exclude-test-utils-from-build.md) | dx | P1 | S | 150 | ✅ DONE · pushed onto PR [#4464](https://github.com/chmonitor/chmonitor/pull/4464) |
| 182 | [merged-diff-session-owner.md](182-merged-diff-session-owner.md) | security | P2 | S | 177 | 🔄 IN PROGRESS · PR [#4498](https://github.com/chmonitor/chmonitor/pull/4498) |
| 183 | [telemetry-lockfile-refresh.md](183-telemetry-lockfile-refresh.md) | dx | P1 | S | 158 | ✅ DONE · pushed onto PR [#4495](https://github.com/chmonitor/chmonitor/pull/4495) |
| 184 | [session-charts-mock-restore.md](184-session-charts-mock-restore.md) | tests | P1 | S | 177 | ✅ DONE · pushed onto PR [#4496](https://github.com/chmonitor/chmonitor/pull/4496) |
| 185 | [docs-typecheck-fix.md](185-docs-typecheck-fix.md) | dx | P1 | S-M | 142 | ✅ DONE · included in PR [#4499](https://github.com/chmonitor/chmonitor/pull/4499) |
| 186 | [fix-five-red-prs.md](186-fix-five-red-prs.md) | dx | P1 | S-M | PRs 4474/4477/4479/4485/4498 | ✅ DONE · pushed onto the five PRs |
| 187 | [refresh-reconciliation.md](187-refresh-reconciliation.md) | perf | P1 | M | — | ⏳ TODO |
| 188 | [active-alerts-batch.md](188-active-alerts-batch.md) | perf | P1 | M | — | 🔄 IN PROGRESS · PR [#4503](https://github.com/chmonitor/chmonitor/pull/4503) |
| 189 | [session-resolve-cache.md](189-session-resolve-cache.md) | perf | P2 | M | 195 | 🔄 IN PROGRESS · PR [#4502](https://github.com/chmonitor/chmonitor/pull/4502) (session half; `conn:` half is 195) |
| 190 | [alert-suggestions-batch.md](190-alert-suggestions-batch.md) | perf | P2 | S-M | — | 🔄 IN PROGRESS · PR [#4504](https://github.com/chmonitor/chmonitor/pull/4504) |
| 191 | [data-endpoint-row-cap.md](191-data-endpoint-row-cap.md) | perf | P2 | S-M | — | 🔄 IN PROGRESS · PR [#4501](https://github.com/chmonitor/chmonitor/pull/4501) |
| 192 | [batch-roundtrip-loops.md](192-batch-roundtrip-loops.md) | perf | P2 | M | — | 🔄 IN PROGRESS · PR [#4506](https://github.com/chmonitor/chmonitor/pull/4506) |
| 193 | [hot-path-quick-wins.md](193-hot-path-quick-wins.md) | perf | P2 | S | — | 🔄 IN PROGRESS · PR [#4500](https://github.com/chmonitor/chmonitor/pull/4500) |
| 194 | [connection-pool-cap.md](194-connection-pool-cap.md) | perf | P2 | S-M | — | 🔄 IN PROGRESS · PR [#4505](https://github.com/chmonitor/chmonitor/pull/4505) |
| 195 | [connection-store-credential-cache.md](195-connection-store-credential-cache.md) | perf | P2 | S-M | 189 | 🔄 IN PROGRESS (branched from #4502) |
| 196 | [mock-clickhouse-worker.md](196-mock-clickhouse-worker.md) | direction | P1 | L | — | 🔶 SUPERSEDED by 204 (the mock moves to its own repo, chmonitor/fakehouse) |
| 197 | [restore-mocks-three-perf-prs.md](197-restore-mocks-three-perf-prs.md) | tests | P1 | S | 191/189/192 | 🔄 IN PROGRESS |
| 199 | [rebase-4474.md](199-rebase-4474.md) | dx | P1 | S | 157 | 🔄 IN PROGRESS |
| 200 | [docker-no-hosted-telemetry.md](200-docker-no-hosted-telemetry.md) | security | P1 | M | 4458 | 🔄 IN PROGRESS · PR [#4508](https://github.com/chmonitor/chmonitor/pull/4508) |
| 201 | [peerdb-rules-owner.md](201-peerdb-rules-owner.md) | bug | P1 | S | 4457 | 🔄 IN PROGRESS · PR [#4509](https://github.com/chmonitor/chmonitor/pull/4509) |
| 202 | [notification-limits-input.md](202-notification-limits-input.md) | bug | P2 | S | 4456 | 🔄 IN PROGRESS · PR [#4507](https://github.com/chmonitor/chmonitor/pull/4507) |
| 203 | [whats-new-release-pr.md](203-whats-new-release-pr.md) | dx | P2 | S-M | 4284 | ✅ NO-OP · already fixed by #4301/#4302/#4451; the issue stays open until the next release run is observed |
| 204 | [mock-clickhouse-standalone-repo.md](204-mock-clickhouse-standalone-repo.md) | direction | P1 | L | 196 (superseded), 4299 | ✅ DEPLOYED · [chmonitor/fakehouse](https://github.com/chmonitor/fakehouse) live at fakehouse.chmonitor.dev (built in an Opus Rex session) |
| 205 | [metric-log-schema-probe.md](205-metric-log-schema-probe.md) | dx | P2 | S | 163 | ✅ DONE · probe showed `throwIf` needs a constant message; the schema facts came from the real query corpus instead |
| 206 | [limits-panel-test-mocks.md](206-limits-panel-test-mocks.md) | tests | P1 | S | 202 | ✅ DONE · pushed onto PR [#4507](https://github.com/chmonitor/chmonitor/pull/4507) |
| 207 | [ui-badge-tab-padding.md](207-ui-badge-tab-padding.md) | dx | P2 | M | — | 🔄 IN PROGRESS · PR [#4511](https://github.com/chmonitor/chmonitor/pull/4511) |
| 208 | [fakehouse-three-year-history.md](208-fakehouse-three-year-history.md) | direction | P2 | S-M | fakehouse repo | ✅ DONE · merged as [chmonitor/fakehouse#1](https://github.com/chmonitor/fakehouse/pull/1) and deployed (1095-day span verified live) |
| 209 | [kv-write-budget.md](209-kv-write-budget.md) | perf | P1 | M | approved by maintainer | 🔄 IN PROGRESS · PR [#4518](https://github.com/chmonitor/chmonitor/pull/4518) · projected ~350-490 writes/day; analytics proof pending a day |
| 210 | [cron-config-alignment.md](210-cron-config-alignment.md) | dx | P1 | S | account prune | 🔄 IN PROGRESS · PR [#4516](https://github.com/chmonitor/chmonitor/pull/4516) |
| 211 | [no-prose-root-instructions.md](211-no-prose-root-instructions.md) | dx | P2 | M-L | — | 🔄 IN PROGRESS · PR [#4519](https://github.com/chmonitor/chmonitor/pull/4519) · AGENTS.md 65.5KB → 23.9KB; ablation not run |

### Round-6 notes

- 141 depends on 140: the docs should describe the final root script names.
- 149 is a decision plan: the recommended default is internal-only; publishing
  is a product decision that needs its own plan.
- 150 and 152 touch the same mock-leak area: 150 removes the leaking partial
  mocks, 152 makes the validator suite fail loudly if one ever leaks again.
- 162 follow-up (from its executor): other `resolveProxyCredentials` callers
  (`browser-connections/charts/$name.ts`, `tables/$name.ts`,
  `lib/compare/merged-diff-hosts.ts`) still pass no owner, so they do not
  enforce ownership. Extend the same binding there before calling SEC-04 closed.

### Round-6 findings considered and rejected

- **"cluster-topology.md cites the old path"**: mis-attributed.
  `docs/knowledge/cluster-topology.md` already states the current
  `apps/dashboard/src/components/cluster-topology/` path and explains the
  pre-#1613 location as history.
- **"Override floors drift across the pnpm workspaces"**: by design.
  `docs/knowledge/lockfile-security.md` documents a per-lockfile procedure: each
  workspace raises a floor only when an advisory hits that lockfile, so
  differing floors are expected, not drift.
- **"bug-handler pins TypeScript ^5.7.0 while the rest use ^6"**: real but
  trivial (devDependency in an isolated app with its own lockfile); not worth a
  plan.
- **health `TODO(27)` action-invocation history**: the TODO documents why the
  `alert_events` schema does not fit action invocations; forcing a row would be
  misleading audit data. Not worth a plan until the schema is extended.

## How "done" is judged (every plan)

Each plan defines:
- **Goal** — a single measurable outcome.
- **Real test** — a test that *fails today* (or would fail if the behaviour
  regressed) and passes after the change. Not a tautology.
- **Verification** — the exact commands to prove it (build + targeted test).

Testing note (CLAUDE.md): use **Bun test** for unit/logic and **Cypress** for
component/e2e. Jest has known hanging issues — do not add Jest.
