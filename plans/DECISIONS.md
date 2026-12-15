# Open decisions

One sheet for every plan that is blocked on a human decision rather than on
code. Each entry names what is actually being decided, a recommended default,
the cost of approving it, and what happens next. A `needs-design` plan is not
implemented until its decision is made.

| Plan | Decision | Recommended default |
|---|---|---|
| 21 SSO / SAML | Which SSO mechanism | Clerk enterprise connections |
| 23 RBAC | Role model and gated routes | viewer/operator/admin from Clerk org roles |
| 24 Multi-org pooling | Whether to build | Defer |
| 38 Grafana plugin | Whether to build | Defer until demand |
| 40 Terraform provider | Whether to build | Defer until the API is stable |
| 42 Kafka control | Redesign vs drop | Drop or redesign as guidance-only |
| 65 Live demo | New demo cluster vs existing demo | Reuse the existing cloud demo |
| 103 Polar cutover | Operator action | Complete the cutover, then delete the dashboard route |

## 21 — SSO / SAML for Enterprise

- **What is being decided**: whether we validate SAML ourselves, or delegate
  SSO to Clerk's enterprise connections.
- **Recommended default**: Clerk enterprise connections. Do not build a
  bespoke SAML assertion validator; map IdP group claims to Clerk org roles and
  let plan 23 consume them.
- **Cost**: Clerk enterprise plan plus a build plan for JIT org/user mapping.
- **On approval**: execute plan 21 with that constraint; its open questions
  collapse to the group→role mapping.

## 23 — RBAC roles for Enterprise

- **What is being decided**: the role set and which routes each may call.
- **Recommended default**: viewer / operator / admin mapped from Clerk org
  roles; OSS and non-Clerk deployments fail open to a single all-access
  operator; gate only write/control routes (query kill, DDL, connection and
  alert-rule mutations).
- **Cost**: M.
- **On approval**: execute plan 23.

## 24 — Enterprise multi-org pooling

- **What is being decided**: whether one subscription should span several
  Clerk orgs.
- **Recommended default**: defer. Host pooling already works within an org
  (`countOwnerHosts`); the repo shows no customer evidence for multi-org
  billing, and it adds a parent-org mapping table plus pooled-limit logic.
- **On approval**: design the D1 org-group table first, then plan 24.

## 38 — Grafana datasource plugin

- **What is being decided**: whether to maintain a Grafana plugin.
- **Recommended default**: defer. It bootstraps a separate Go/Grafana SDK
  package with its own signing and registry. Check first whether the docs'
  existing Grafana recipe (pointing Grafana's ClickHouse datasource at the
  chmonitor API) covers the need.
- **On approval**: build it as a separate package, never inside the monorepo
  build graph.

## 40 — Terraform provider

- **What is being decided**: whether to ship a Terraform provider.
- **Recommended default**: defer until the public API is stable and versioned.
  A provider must track every CRUD surface; the API-key lifecycle (plan 165) is
  an example of an API that is still moving.
- **On approval**: separate Go package, registry publish, GPG signing.

## 42 — Kafka consumer control

- **What is being decided**: whether broker-admin operations belong in the
  product at all.
- **Recommended default**: close as won't-fix, or redesign as guidance-only
  (show lag and recommend commands). Pause/resume/offset-reset are destructive
  writes to a customer's broker, which the project's trust model excludes.
- **On approval**: a redesign spike, not plan 42 as currently specified.

## 65 — Live demo (embedded, public read-only)

- **What is being decided**: whether to stand up another public ClickHouse or
  reuse the demo the product already serves.
- **Recommended default**: reuse the existing cloud demo host (anonymous
  visitors already see the read-only demo in cloud mode) and add the landing
  CTA that links to `dash.chmonitor.dev/overview?host=0`. A separate demo
  cluster would need a read-only ClickHouse user with broad `system.*` grants.
- **On approval**: a small landing plan (CTA + `/demo` page) that links to the
  existing demo.

## 103 — Polar cutover (operator action)

The `apps/cloud-hooks` worker is built and tested; the cutover is operational:

1. Point the Polar webhook endpoint at
   `https://hooks.chmonitor.dev/webhooks/polar`.
2. Send a test delivery and confirm it is accepted (not 403) and recorded.
3. Once traffic is confirmed on hooks, delete the dashboard route
   `apps/dashboard/src/routes/api/v1/webhooks/polar.ts` and its test, and drop
   the dashboard's Polar webhook secret.

Until step 3, the dashboard keeps a thin adapter (see `plans/103`).
