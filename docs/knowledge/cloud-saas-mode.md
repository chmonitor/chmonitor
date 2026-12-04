---
id: cloud-saas-mode
title: Cloud (SaaS) mode — one codebase, two products
type: spec
status: active
updated: 2026-12-04
tags:
  - saas
  - cloud
  - auth
  - hosts
  - onboarding
related:
  - deployment
  - agentstate-conversation-store
  - conventions
  - commercial-license
---

# Cloud (SaaS) mode

`dash.chmonitor.dev` is the hosted product; Docker / Kubernetes / a self-built
Cloudflare Worker are the self-hosted (OSS) product. **Same codebase** — the only
difference is runtime configuration, gated by the **cloud-mode** flag.

Operators who already self-host ClickHouse should buy a
[commercial license](commercial-license.md), not a hosted Polar seat.

## The invariant

FAIL-CLOSED to self-hosted. Unset/junk `CHM_CLOUD_MODE` (runtime) or
`VITE_CLOUD_MODE` (build) → NOT cloud → OSS behaviour unchanged. Cloud is purely
additive; it never removes a monitoring feature. Mirrors `lib/edition`'s
fail-open design (edition already lists `cloud` as an enterprise feature).

## One resolver per setting

`CHM_DEPLOYMENT_MODE` alone must give correct defaults, and every reader must
give the same answer for the same env. So:

- **Booleans:** `parseBool` in `lib/config/parse-bool.ts` is the only boolean
  grammar (`true/1/yes/on`, `false/0/no/off`, case-insensitive, else
  `undefined` → mode default). `CHM_CLOUD_MODE` adds the literal `cloud`
  (`parseCloudModeFlag`). Server readers, client `featureFlags`, the agent tool
  gates and `server-sweep` all use it. `vite.config.ts` bakes boolean `VITE_*`
  flags as the literal `'true'`/`'false'` via `lib/config/client-env.ts`
  (`=1` → `'true'`; an unrecognised explicit value → `'false'`).
- **Auth provider:** `getAuthProvider(getEnv?)` in `lib/auth/provider.ts` is
  the only server resolver. Precedence: runtime `CHM_AUTH_PROVIDER` → build-time
  `VITE_AUTH_PROVIDER` → runtime `CHM_DEPLOYMENT_MODE` default → build-time
  `VITE_DEPLOYMENT_MODE` default. A provider baked at build time is never lowered
  by a runtime mode: a clerk build run with `CHM_DEPLOYMENT_MODE=oss` stays clerk
  (otherwise the client shows sign-in while every API route runs open). `vite.config.ts` bakes `VITE_AUTH_PROVIDER`
  only when it is set, so a prebuilt image run with just
  `CHM_DEPLOYMENT_MODE=cloud` gets `clerk`. The client reads
  `getBuildAuthProvider()` (baked value, else the baked mode default).
- **Public read:** `publicReadEnabled()` (api-guard and feature-permissions) and
  `/api/v1/config` all read `resolveConfig(...).clerkPublicRead`, so
  `CHM_DEPLOYMENT_MODE=cloud` turns it on and an explicit `false` still wins.
- Legacy `NEXT_PUBLIC_*` names are no longer read anywhere.

`src/lib/config/__tests__/resolver-consistency.test.ts` runs the
{mode} × {CHM_AUTH_PROVIDER} matrix through every call site.

## Cloud mode is a BUILD-TIME contract (#2515)

Enabling cloud mode requires a **cloud build**, not just a runtime flag. The
client bundle only ever sees the baked-in `VITE_CLOUD_MODE` (inlined from the
canonical `CHM_CLOUD_MODE` in `vite.config.ts` at build time); it never reads
runtime env. So booting a **prebuilt OSS image** (e.g. the published Docker
image, client built without `VITE_CLOUD_MODE`) with runtime
`CHM_DEPLOYMENT_MODE=cloud` / `CHM_CLOUD_MODE=true` **splits the product**: the
server enforces cloud (demo-host guard, private-host blocking) while the client
renders OSS UI (no demo badges, no welcome flow). The correct way to enable
cloud is to set `CHM_CLOUD_MODE` **before the build** so the VITE derivation
runs — which is exactly what `dash.chmonitor.dev` does via committed
`.env.production` + `CHM_BUILD_ENV=production`.

The reverse (a cloud build with the runtime var unset) is safe — fail-closed
degrades BOTH halves to OSS together.

**Guard:** `detectCloudModeMismatch(runtimeEnv)` in `lib/cloud/cloud-mode.ts`
returns `{ server, clientBuild, mismatch }`. `/api/healthz` computes it every
readiness check, logs a prominent `warn(...)` on mismatch, and surfaces the
result as `cloudMode` in its JSON so operators (and probes) can spot the
split-brain. Detection is pure and unit-tested (`cloud-mode.test.ts`); the
`clientBuildValue` arg is injected there to vary the build-time half.

## Behaviour matrix

| | Self-hosted (default) | Cloud (`CHM_CLOUD_MODE=true`) |
|---|---|---|
| Env `CLICKHOUSE_HOST` | operator's real hosts, full access | public **read-only demo** (`source:'demo'`) |
| Anonymous | sees env hosts | sees the demo (explore, no account) |
| Signed-in | sees env hosts | demo hidden → own D1 connections only; zero → welcome/setup |
| Auth | usually `none`; CLI device login **off** (`CHM_DEVICE_LOGIN=auto`) — opt in with `true` for device-only tokens on a trusted LAN | Clerk + `CHM_CLERK_PUBLIC_READ=true`; CLI device login **on** when `CHM_API_KEY_SECRET` is set |
| Per-user conns | optional | on (`VITE_FEATURE_USER_CONNECTIONS_DB=true`) |
| Agent (anon) | IP rate limit only, no daily cap | daily guest cap (default 3) + tighter RL (5/min); D1 `guest:<ip-hash>` |
| Agent control tools (`kill_query`, `optimize_table`, `kill_mutation`) | **on** when auth is `none` or the caller is signed in; off for an anonymous Clerk visitor | **off**; `AGENT_ENABLE_CONTROL_TOOLS=true` enables them for signed-in callers only — anonymous visitors never get them. Resolver: `lib/ai/agent/control-tools-gate.ts`; `actions` permission still applies; own connections stay read-only |
| Per-owner settings reads (alert config, routing, quiet hours, maintenance windows, PeerDB rules, webhook targets, Postgres) | fetched for everyone | anonymous: not fetched; `useCloudAccess()` (`lib/cloud/use-cloud-access.ts`) is `'guest'`, the query stays off and the page shows one `SignInRequired` (`components/auth/sign-in-required.tsx`) instead of per-panel errors (#3957) |
| Per-owner config owner (`resolveConfigOwner` in `lib/health/alert-routing-auth.ts`) | session owner, else `''` | never `''`: session owner; a `chm_` key's subject for user-scoped GETs only; otherwise 401. Billing-scoped config (quiet hours, maintenance windows, PeerDB rules) needs a session (#3958) |
| Agent integration tools (PeerDB, Postgres; read-only) | **on** when configured and reachable (probe pinned per conversation); `false` flag turns off | **off** for anonymous visitors whatever the flag; signed-in users need `CHM_FEATURE_PEERDB_AGENT=true` / `CHM_FEATURE_POSTGRES_SOURCE=true` (the sources are the operator's env). Resolver: `lib/ai/agent/integration-tools-gate.ts` |
| Agent (signed-in) | env hosts; own saved connections if enabled | demo → 403 `demo_hidden`; own saved connection → queried directly. Errors render as actionable notices (`mapAgentConnectionError`); zero hosts → add-connection prompt on the welcome screen |
| Digest window, notification limits, log alert level, PeerDB log alert settings | instance settings, saved under owner `''` (the row the sweep reads); writable with the `settings` write permission, plus a session under Clerk | read-only: GET reports `editable: false` and the operator's value, PUT/DELETE return 403, panels show `OperatorManagedNotice`. Gate: `lib/health/instance-settings.ts` (#4446) |
| Maintenance windows / quiet hours | saved under owner `''`; the sweep reads them and silences env-host alerts | saved under the signed-in owner; the sweep only checks env hosts with owner `''`, so they silence nothing yet. Both panels show `SilencingScopeNotice` (`components/health/silencing-scope-notice.tsx`) saying so. Per-owner sweep is the real fix (#3802) |
| Browser connections (`browser-connections/{proxy,sessions,test}`, `AddHostDialog`) | anonymous allowed; browser-only storage works without an account | **require sign-in** (or a valid `chm_` key): routes answer 401 `Authentication required` via `isAuthenticatedRequest` + `jsonError` (`CHM_CLERK_PUBLIC_READ` does not relax it). `AddHostDialog` gates inside the dialog: anonymous visitors see `SignInToConnect`, not the form, whatever opened it; the "Browser-only storage still works" line is hidden. Classified as `sign_in_required` in `lib/connection-errors.ts` |

**The agent on a user's own connection.** `POST /api/v1/agent` accepts a
negative `hostId`. After resolving the caller, the route calls
`resolveAgentConnection` (`lib/ai/agent/host-query.ts`): `store.list(userId)`
→ the entry with that `hostId` → `engine === 'clickhouse'` →
`getCredentials(userId, id)`. Both store calls are scoped to the user, so a
foreign id is a 404. Guests, browser-stored ids (`-1..-999`), Postgres
connections and disabled storage are 400 `USER_CONNECTION_HOST_UNSUPPORTED`
with an `error.reason`. The binding reaches every tool call through
`AsyncLocalStorage` (`bindToolsToConnection` in `createAllTools`), and
`readOnlyQuery` in `tools/helpers.ts` dispatches on it, so the advisor and
forecaster libraries work unchanged. Rules: a bound call may only target the
bound id (a model-supplied `hostId: 0` throws instead of reaching the demo); a
negative id with no binding throws and never reaches `fetchData`; the
connection path forces `readonly = 1`; the host-keyed metadata cache is skipped
(every user's first connection is `-1000`). `CONNECTION_UNSUPPORTED_TOOLS`
(`tools/index.ts`) return a clear error on a connection instead:
`explain_anomaly_score` / `generate_cluster_report` (stores keyed by host id
alone), `forecast_disk_capacity` / `suggest_ttl_adjustment` (gate on
`checkTableExists(hostId)`, which probes the env host list), and the control
tools (writes). `estimate_mutation_impact` runs but has no duration projection
for the same `checkTableExists` reason. Never use a
module-level "current connection": requests for different users share one
isolate. Tests: `lib/ai/agent/__tests__/host-query.test.ts`,
`routes/api/v1/__tests__/agent.user-connection.test.ts`.

Read-only on the demo is *enforced* by the existing public-read gate: anonymous
principals can only read, and signed-in users never see the demo. The `readOnly`
flag on `MergedHostInfo` is the UI cue.

**Demo grants.** The demo ClickHouse user must be granted `SELECT ON system.processes`
(in practice the documented `GRANT SELECT ON system.*`). Without it the Active
Queries KPI, `running-queries-count`, `health-long-running-queries`,
`insight-active-queries` and `oom-killed-queries` return 403 `permission_error`
(#3526); the KPI card renders "No access to system.processes" rather than a
false "0 running". The grant lives on the external demo host, not in this repo.

**Public-demo allowlist.** A deploy may bind more env hosts than it wants to
show publicly. `CHM_CLOUD_DEMO_HOSTS` (comma list of `CLICKHOUSE_NAME` entries)
narrows the demo to a named subset — e.g. `CHM_CLOUD_DEMO_HOSTS=duet-ubuntu`
exposes only that host to anonymous visitors; any other bound host stays
private. Cloud-mode only; unset = all env hosts are the demo. Filter is
fail-open: a zero-match allowlist (typo) passes through ALL hosts rather than
black out the demo (empty host list = 503). The host `id` (index into
`CLICKHOUSE_HOST`) is preserved so `?host=<id>` routing keeps resolving.
Implemented in `lib/cloud/demo-hosts.ts` (`filterToDemoHosts`), applied at
`routes/api/v1/hosts.ts` (the shown list) and `lib/api/clickhouse-config.ts`
(`getClickHouseConfigsFromEnv` → live status / health / notifications).

**The demo host MUST resolve through public DNS.** Cloudflare Workers resolve
origin hostnames over public DNS only, so a tailnet-only name works from your
laptop and fails at the edge with Cloudflare error **1016**. A `*.ts.net`
MagicDNS name is exactly that: it answers on a tailnet-connected box and has no
public record anywhere else.

The failure is invisible to every liveness probe. `/api/health`,
`/overview?host=0`, the inlined-Clerk-key check and the agent gateway all stay
green, because the Worker itself is fine — it just cannot dial the origin. What
breaks is every guest data read, and in cloud mode the demo *is* the whole
anonymous product. Observed 2026-09-27 as #3449.

Two checks catch it, both anonymous:

```sh
curl -sS -o /dev/null -w '%{http_code}\n' \
  'https://dash.chmonitor.dev/api/v1/host-status?hostId=0'   # 500 + "error code: 1016"
curl -sS 'https://dash.chmonitor.dev/api/healthz'             # 503, hosts[0].status "down"
```

`/api/healthz` reports 503 for the **whole deployment** when a single host is
down, so read it as a host signal, not a Worker signal. The
`local:prod` desk job runs both every 30 minutes, and
`.claude/skills/verify-production/SKILL.md` is the full write-up. Note that
`verify-deploy.ts --skip-auth` alone does **not** prove the Worker can query
ClickHouse — only the authenticated half does.

Fixing it is a secret change, not code: give the demo public ingress (Tailscale
Funnel, a reverse proxy) or point `CLICKHOUSE_HOST` at an already-public
ClickHouse. Do **not** try to fix it with the allowlist: `filterToDemoHosts`
fails open, so renaming entries neither breaks nor fixes the demo (see above).
The public ClickHouse Playground is *not* a drop-in — it denies `SELECT` on the
`system.*` tables the operational pages read.

## CLI auth discovery

`chm auth login` probes public `GET /api/v1/auth/cli` (exempt from the
`/api/v1` auth gate). Response `method` is `none` | `device` | `api_key` —
no `auth_mode` in CLI config. Resolver:
`apps/dashboard/src/lib/auth/cli-auth-discovery.ts` (route
`routes/api/v1/auth/cli.ts`). Device-login enablement still comes from
`CHM_DEVICE_LOGIN` + `CHM_API_KEY_SECRET` as in the matrix above
(resolver `lib/auth/device-login-config.ts`, codes stored in D1 or memory by
`lib/auth/device-code-store.ts`). See
[standalone-cli.md](standalone-cli.md).

## Files

- `apps/dashboard/src/lib/cloud/cloud-mode.ts` — resolvers + `parseCloudMode` + `detectCloudModeMismatch` (build-time-vs-runtime split-brain guard, #2515). Tested.
- `apps/dashboard/src/routes/api/healthz.ts` — logs a `warn` and reports `cloudMode` (the mismatch result) on every readiness check.
- `vite.config.ts` `loadDeployEnv` + CLIENT_ENV + `src/vite-env.d.ts` — client `VITE_CLOUD_MODE` DERIVES from canonical `CHM_CLOUD_MODE` (set once).
- `apps/dashboard/.env.production` (+ `.env.preview` overlay) — **single source of truth** for the hosted product's non-secret config (`CHM_CLOUD_MODE=true`, `CHM_FEATURE_USER_CONNECTIONS_DB=true`, auth, LLM). `wrangler.toml` declares NO `[vars]`.
- `apps/dashboard/scripts/patch-wrangler-env.ts` — reads `.env.production`/`.env.preview`, injects the non-`VITE_` keys as Worker runtime `[vars]` at deploy.
- `.github/workflows/cloudflare.yml` build step — `build:preview` (PRs) / `build:production` (main) set `CHM_BUILD_ENV`; values come from the `.env*` files, none hardcoded.
- `lib/swr/use-merged-hosts.ts` — demo tagging, hide-when-signed-in; exposes `cloudMode` / `isSignedIn`.
- `components/host/host-switcher.tsx` — Demo / read-only badges; `demo` behaves like `env` for live status (server-backed by index).
- `components/host/first-run-empty-state.tsx` — welcome/setup (cloud signed-in / cloud anon / self-hosted). Gate `ClerkSignInButton` behind `isClerkEnabled()`. Signed-in cloud goes straight to connect (no Polar plan picker). `POST /api/v1/user-connections` does not require a Polar subscription. Paid path is landing `/pricing` → `hooks.chmonitor.dev/checkout/license`. The dashboard has no `/billing` page.
- `routes/sign-in.tsx` + `routes/sign-up.tsx` + `components/clerk/auth-page.tsx` (#3092) — human HTML auth entry. Clerk-on: sidebar modal CTA. Clerk-off: "use the dashboard Sign in control". `/login` redirects to `/sign-in`. **Never** serve agent markdown here. `/auth.md` (in `start.ts`) stays the agent-facing document. `HUMAN_AUTH_PATHS` is excluded from page markdown negotiation; responses send `Cache-Control: private, no-store` and markdown responses send `Vary: Accept` so a crawler HIT cannot poison browsers.
- `components/host/first-run-gate.tsx` + `first-run-decision.ts` — enforce the "signed-in ⇒ no demo data" invariant at the render boundary. The active host for data comes from `?host=` (`useHostId`), which is DECOUPLED from the visible host list; a stale `?host=0` (carried over from browsing the demo while anonymous) points at the now-hidden demo, and `resolve-host-fetch.ts` falls back to the server/demo host for an id not in the merged list — so a signed-in, zero-connection user could otherwise see demo data. The gate refuses to render the routed page (its charts fetch `?host` directly) until the active host resolves to one of the user's OWN visible hosts: while their connections load it shows a skeleton (never demo charts); with zero it routes to `/setup`; with some it re-points `?host` at a real host. Discriminator is deterministic — user connections use NEGATIVE ids (`DB_CONNECTION_HOST_ID_START = -1000`), env/demo use `0,1,2…`, so a non-negative `?host` for a signed-in user is always the demo. OSS + anonymous-cloud behaviour is unchanged. Invariant covered by `first-run-decision.test.ts`.
- `components/host/demo-unavailable-banner.tsx` + `demo-unavailable.ts` (#3592) — when the ACTIVE host is `source:'demo'` and its `host-status` probe fails (demo origin restarting, tunnel 502/1033), `FirstRunGate` renders a "Demo temporarily unavailable" `Alert` with Retry above the page instead of leaving guests with unexplained empty cards. `isDemoUnavailable(source, error)` is the only gate: `env`/`browser`/`database` hosts never show it, so self-hosted is unchanged. Shares the host-status query key with the switcher (no extra request); `useHostStatus` now also returns `refetch`/`isFetching`. Tested in `demo-unavailable.test.tsx`.
- `lib/cloud/reject-demo-host.ts` (#2172) — the SERVER-side half of the same invariant, since the gate above is client-render-only and a hand-crafted `GET /api/v1/charts/$name?hostId=0` would otherwise still reach the demo. `isDemoHostBlockedForRequest(hostId, bindings)` rejects a non-negative `hostId` when `isCloudModeServer()` is true AND the caller is an authenticated Clerk principal (`isSignedInServer()`) — the same negative-vs-non-negative discriminator as `first-run-decision.ts`. OSS and anonymous-cloud callers are unaffected (both legitimately use `hostId=0`). Wired into every `/api/v1/*` data route that resolves a user-supplied `hostId` against the env/demo ClickHouse host — the two `resolve-host-fetch.ts` entry points (`routes/api/v1/charts/$name.ts`, `routes/api/v1/tables/$name.ts`) plus `overview.ts`, `host-status.ts`, `health/snapshot.ts`, `health/checks.ts`, `notifications.ts`, `findings.ts`, `insights.ts`, `insights/generate.ts`, `actions.ts`, and the `explorer/*` routes (`query.ts` GET+POST, `preview.ts`, `query-log.ts`, `tables.ts`, `projections.ts`, `skip-indexes.ts`, `columns.ts`, `databases.ts`, `ddl.ts`, `dependencies.ts`, `indexes.ts`) — right after each route's own non-negative-integer `hostId` boundary check; a blocked request gets a 200 structured-empty response shaped to match that route's own conventions (`{success:true, data:[]/null, metadata.unavailable}`, or a flat `unavailable`/`error` field where that's the route's idiom), never a 403. Deliberately NOT wired into `management.ts` (POST only echoes a locally-generated DDL string + static message, no ClickHouse data) or `insights/weekly-report.ts` (reads a D1-only store, never queries ClickHouse). Tested in `reject-demo-host.test.ts` (boolean logic) and each route's own `__tests__/cloud-demo-host-guard.test.ts` (OSS / anonymous-cloud / authenticated-cloud+hostId=0 / authenticated-cloud+negative-hostId).
- `lib/dashboard-storage/` — saved Chart Builder dashboards. Client entrypoint (`index.ts`) picks D1 (per-owner, cross-device, optional read-only sharing) vs. localStorage the same way conversations do — via `featureFlags.conversationDb()` (same `CHM_CLOUD_D1` + Clerk gate, no dedicated flag) — so OSS/self-host and cloud-signed-out always get the localStorage path. `d1-store.ts` + `auth.ts` are server-only (never imported by client code — reached only through `routes/api/dashboards/*`); the public `share/$slug` read is the one deliberately owner-unscoped query, projecting only `{name, charts}`. See `plans/56-dashboard-d1-persistence-sharing.md`.

## Sample-cluster onboarding preset

A DIFFERENT concept from the cloud `demo` host above (that one is server
env-configured and cloud-only): "Try with sample ClickHouse" is a preset users
of EITHER product add through the normal add-host flow, so it works in
self-hosted OSS too — the main barrier it removes is "must own a ClickHouse
cluster to try the product at all" (self-hosted zero-host first-run, and cloud
signed-in users whose demo is hidden). Cloud anonymous visitors already get an
automatic demo, so they don't see this CTA.

- `components/connections/sample-preset.ts` — the single constant
  (`SAMPLE_CLUSTER_PRESET`: name/host/user/password) + `isSampleClusterHost`
  matcher. Points at the public ClickHouse Playground (`play.clickhouse.com`,
  user `explorer`, no password) — genuinely public/non-secret creds, DDL/INSERT
  rejected server-side (verified). **Caveat**: that shared public demo also
  denies SELECT on several `system.*` tables chmonitor relies on (`query_log`,
  `parts`, `merges`, `processes`, `replicas`, `mutations`, `disks`, `errors`,
  `storage_policies` — verified via direct query); schema browsing
  (`tables`/`databases`), `system.metrics`/`settings`/`functions`, and the SQL
  explorer/AI chat work. Operational monitoring pages will show their normal
  empty/error states against it. Swapping to a differently-provisioned public
  demo (broader `system.*` access) is a one-constant change.
- `components/connections/connection-form.tsx` — `showSamplePreset` prop
  renders a "Use sample" quick-fill button (only passed by `AddHostDialog`, so
  it never appears in the edit-connection flow).
- `components/connections/add-host-dialog.tsx` — `initialPreset?: 'sample'`
  prefills the form when opened from a sample CTA; parents MUST pass it
  explicitly (including `undefined`) on every open since the dialog instance is
  reused/toggled, not remounted per-CTA. Prefill only — same test/save
  validation and host-limit path as any manual entry, no bypass. Also fires
  `sample_cluster_connected` / `sample_to_real_converted` (see
  `lib/analytics/events.ts`) by comparing the saved host against
  `isSampleClusterHost`. Additionally takes `initialEngine?: ConnectionPreset`
  (which tab to open on) and is **engine-aware**: it tracks the form's current
  preset via `ConnectionForm`'s `onEngineChange`, swaps the dialog
  title/description through `addHostDialogChrome(preset)` (connection-presets.ts,
  "Add Postgres source" vs "Add ClickHouse host"), passes
  `engineForPreset(preset)` to `ConnectionHelpPanel engine=…`, and on a
  successful Postgres save routes to `/postgres/queries?pg=<connectionId>`
  (the `?pg=` id space) instead of `?host=`.
- `components/connections/connection-help-panel.tsx` — right-side guidance aside;
  `engine?: SourceEngine` prop renders a ClickHouse or Postgres variant (flow
  diagram third node + accent tint, requirements list). Fail-closed to
  ClickHouse.
- `components/host/first-run-empty-state.tsx` — `EngineChooser` renders a
  two-engine chooser: "Connect ClickHouse" (`welcome-add-host`) plus, when
  `isFeatureEnabled('postgresSource')`, "Connect Postgres" (Beta,
  `welcome-add-postgres`) in `ConnectYourHost` (cloud signed-in) and
  `SelfHostedSetup`; each opens `AddHostDialog` on the matching tab. Falls back
  to a single full-width ClickHouse button when the flag is off (zero visual
  change for OSS ClickHouse-only). Secondary "Try with sample ClickHouse" CTA
  stays below; not in `SignInToConnect` (redundant with the automatic demo).
- `components/host/sample-cluster-banner.tsx` (+ `sample-cluster-banner-
  dismissed.ts`) — persistent, dismissible "Connect your own cluster" convert
  nudge rendered in `app-sidebar.tsx`'s `SidebarHeader` below `HostSwitcher`.
  Shows only once a sample host is connected and no real (non-sample) host
  exists yet; dismissal persists per-browser via localStorage.

## Connection-error help

`lib/connection-errors.ts` → `classifyConnectionError(raw)` maps a raw "Test
connection" error string to a kind (`sign_in_required`, `host_not_allowed`, `invalid_url`,
`auth_failed`, `access_denied`, `dns_error`, `connection_refused`, `tls_error`,
`timeout`, `mixed_content`, `unknown`) with title + explanation + fix + docs
slug. `extractConnectionErrorMessage(body)` handles both response shapes
(`{error:string}` from the test route, `{error:{message}}` from the shared
validation builder). Rendered by `ConnectionErrorPanel` in `connection-form.tsx`.
Docs: `docs/content/guide/guides/connection-errors.mdx` (slug
`guides/connection-errors`). Tested in `lib/connection-errors.test.ts`.

## Guest AI credits — cloud SaaS only

Anonymous Cloud visitors can **actually reach** the agent on the demo host
(`dash.chmonitor.dev`). Clerk public-read still 401s unsigned writes, so
**do not** flip `CHM_FEATURE_AGENT_ACCESS=public`. The guest allow is a
wrapper in `lib/auth/agent-api-auth.ts`: `isCloudModeServer()` +
`publicReadEnabled()` + unsigned → allow only `/api/v1/agent`,
`/api/v1/agents/models`, `/api/v1/agents/config-check`, and
`/api/v1/agent/followups`. `anonymousCapabilities.write` stays false;
actions, SQL console, user-connections, and conversation persist stay
Clerk-only. OSS Clerk deployments stay gated.

The client (`agent-auth-gate.tsx`) treats Cloud + unsigned as a guest
(`ensureAuthed()` true). Unsigned Cloud threads stay in localStorage —
conversation APIs remain Clerk-only.

Guests share the deploy `ANYROUTER_API_KEY`, forced to
`anyrouter:anyrouter/free` by default (`GUEST_DEFAULT_AGENT_MODEL`; `auto` is
still allowed if picked explicitly). Server hardening
(`hardenGuestAgentRequest`) strips body `apiKey` (no BYOK), ignores
`mcpServers` / user-registered MCP, allowlists auto + `anyrouter/free`,
and keeps `hostId` on env/demo (`>= 0`).

They are **not** unlimited: a dedicated daily message cap and a tighter
per-identity rate limit sit in front of the shared AnyRouter key. OSS /
self-host skips this entirely (fail-closed to self-hosted).

- **Identity**: `guestOwnerIdFromIp(ip)` in `lib/billing/guest-ai.ts` →
  `guest:` + first 16 hex chars of SHA-256(client IP). Do **not** key D1 /
  AnyRouter by the literal owner id `guest` (that would share one global
  bucket). IP comes from `clientIpKey(request)`.
- **Daily cap**: `CHM_GUEST_AI_REQUESTS_PER_DAY` (default **3**, fail-closed
  to 3 on unset/junk). ≤ Free (`aiRequestsPerDay` 5). No monthly USD budget,
  no Polar. `applyAiUsageGate` (`routes/api/v1/-agent/billing.ts`) reserves
  `ai_usage_daily` for that guest owner and returns 402
  `details.reason: 'guest_daily_limit'` when exhausted (copy tells them to
  sign in — no Polar jargon).
- **Rate limit**: IP bucket first (existing `RATE_LIMIT_AGENT_PER_MIN`), then
  Cloud guests get `agent:guest:${guestOwnerId}` at
  `RATE_LIMIT_AGENT_GUEST_PER_MIN` (default **5**). Signed-in stays
  `agent:user:${userId}` at 10/min. OSS guests stay IP-only.
- **Usage UI**: `GET /api/v1/billing/usage` returns a slim Guest payload
  (`planId: 'guest'`, `aiMessages` from `getAiUsageToday(guestOwnerId)`) when
  Clerk is missing **and** cloud mode. OSS unsigned stays 401.
  `useAiQuota` / `parseQuota` read `data.aiMessages` so the quota chip shows
  for guests (and signed-in users).
- **AnyRouter attribution**: `openRouterUser` is `${guestOwnerId}/${sessionId}`
  so the usage explorer groups by guest hash, not a single `guest` string.
- **Sign in with AnyRouter** (`CHM_AGENT_ANYROUTER_SIGNIN_ENABLED`, default
  off, on in `.env.production`, `agent.anyrouterSignin` in `/api/v1/config`):
  a guest's own AnyRouter token is kept by `hardenGuestAgentRequest` (any
  `anyrouter:` model; a non-AnyRouter model falls back to the guest default)
  and makes the request BYOK, so the daily cap is not charged. Rate limits,
  MCP and host restrictions still apply. Signed-in users' tokens are stored
  AES-256-GCM encrypted in D1 `user_provider_tokens` (owner+provider bound
  into the GCM additional data; fail closed without key/D1). Key order:
  request key → stored token → deployment key (`selectAgentApiKey` in
  `lib/ai/agent/byok.ts`; tokens in `lib/ai/agent/user-token-store.ts`). An
  AnyRouter 401 on a user token returns `code: 'anyrouter_token_expired'`.
  `/api/v1/agents/anyrouter/login` is on the guest agent path list so
  anonymous Cloud visitors can start sign-in.

## Billing (Polar) — not in the dashboard

The dashboard does **not** sell plans. Polar checkout, license product IDs,
and the customer portal live on landing (`chmonitor.dev/pricing`) and
[`apps/cloud-hooks`](cloud-hooks-worker.md) (`hooks.chmonitor.dev`).

Cloud-only leftovers in the dashboard are **quota / guest AI / fail-open
entitlements**, not Polar seats:

- **Plans catalog**: `lib/billing/plans.ts` still describes Cloud capability
  floors (AI daily/budget, retention). Host/seat hard caps are off (`null`).
  Public paid SKUs are `@chm/pricing` `LICENSE_SKUS` on landing.
- **Entitlements**: `lib/billing/entitlements.ts` + guest AI
  (`lib/billing/guest-ai.ts`, `applyAiUsageGate`). OSS fails open.
- **Usage API**: `GET /api/v1/billing/usage` remains for the agent quota chip
  (including slim Guest payload). No checkout/portal/subscription/can-downgrade
  routes.
- **Polar product env**: `CHM_POLAR_*` belongs in
  `apps/cloud-hooks/.env.production`. Never in dashboard `.env.production` /
  `.env.example`.
- **Webhook**: dashboard `/api/v1/webhooks/polar` is a leftover adapter over
  `@chm/billing-webhook-core` until Polar cutover to hooks. Secrets only — no
  product UUIDs in dashboard env.
- **Setup**: `apps/dashboard/scripts/polar-setup.ts` writes
  `CHM_POLAR_LICENSE_*` to `apps/cloud-hooks/.env.production`.

## Gotchas

- **Browser-connection proxy routes require a sessionToken in cloud mode
  (#2951).** `/api/v1/browser-connections/{proxy,charts/$name,tables/$name}`
  all resolve credentials via `resolveProxyCredentials`
  (`lib/connection-query/resolve-credentials.ts`). It accepts either a
  `sessionToken` (minted by `/browser-connections/sessions` after validating
  the connection) or inline `connection.{host,user,password}` from the request
  body. In cloud mode (`isCloudModeServer()`) the inline path is **rejected**
  — these are public, unauthenticated endpoints, and honoring raw creds would
  let anyone use the deployment as a ClickHouse credential-spraying relay from
  the operator's egress IP. The inline path stays enabled for self-hosted
  deployments (default), which are typically not publicly exposed and rely on
  it for the browser-connections feature. The legitimate client
  (`lib/host-fetch/resolve-host-fetch.ts`)
  always mints a sessionToken first, so this is purely a hardening gate for
  callers hitting the API directly.
- **`/browser-connections/{test,sessions}` are IP-rate-limited (#2978).** Both
  are unauthenticated (must be reachable before a session/connection exists)
  and dial an attacker-supplied host on every request — `test.ts` runs
  ClickHouse `SELECT version()` or Postgres `getPostgresVersion()`, `sessions.ts`
  runs `queryConnection` (`SELECT 1`) plus an encrypt + session-store write on
  success. Without a throttle this is an unauthenticated outbound-connection
  oracle (port/host scanning, credential stuffing) relayed through the
  deployment's own egress IP, even though the SSRF guard above blocks private
  targets. Same `checkRateLimitDurable` pattern as `/api/mcp`
  (`lib/api/rate-limiter.ts`, `getBrowserConnectionRateLimitPerMin`, default
  10/min, env `RATE_LIMIT_BROWSER_CONN_PER_MIN`), with **distinct bucket-key
  prefixes** (`browser-conn-test:ip:` / `browser-conn-sessions:ip:`) so a burst
  against one route doesn't consume the other's budget. The check runs before
  any outbound work: right after body parse in `test.ts` (covers both the
  ClickHouse and Postgres branches from one call site), and in `sessions.ts`
  right after the existing `isEncryptionConfigured()` 503 check (cheaper, no
  socket, checked first) but before body parse / `queryConnection`. Uses its
  OWN dedicated `CHM_RATE_LIMIT_BROWSER_CONN` Worker binding (namespace_id
  `2004` in `wrangler.toml`, `simple = { limit = 10, period = 60 }`) rather
  than sharing `CHM_RATE_LIMIT_API` — that binding's 100/min edge threshold is
  sized for cheap GET data routes and would be far too loose for a route that
  dials out. Applies unconditionally (not cloud-only) since it costs nothing on
  self-hosted deployments.
- `apps/dashboard` is NOT a root pnpm workspace — run `pnpm install` *inside*
  `apps/dashboard`, not just at the monorepo root.
- The dashboard `build` script calls `vite` directly; run via `pnpm run build`
  from inside `apps/dashboard` (its local `.bin`), not from the repo root.
- Build needs `VITE_CLOUD_MODE`/`VITE_FEATURE_USER_CONNECTIONS_DB` inlined to
  exercise cloud behaviour locally — they are build-time, not runtime, on the
  client.
