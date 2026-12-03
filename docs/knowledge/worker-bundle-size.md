---
id: worker-bundle-size
title: Cloudflare Worker Bundle Size
type: decision
status: active
updated: 2026-12-03
tags:
  - cloudflare-workers
  - bundle-size
  - opentelemetry
  - polar
  - performance
related:
  - static-site-architecture
  - deployment
---

# Cloudflare Worker Bundle Size

The dashboard worker (`chmonitor-dash`) deploys with `no_bundle: true`, so `wrangler deploy` uploads **every** file under `dist/server/assets/*.js` against the size limit (uncompressed, 64 MiB).

## Current measurement (2026-12-03)

```
Total Upload: 14258.95 KiB / gzip: 3281.55 KiB   (809 modules)
```

~13.92 MiB uncompressed, ~3.20 MiB gzip. Production deploys are green.
Source: bundle-size CI on main (issue #4282).

## Cloudflare limit change (2026-09-04)

Cloudflare removed the compressed Worker size limits (3 MB free / 10 MB paid).
It now checks only the **uncompressed** bundle, **64 MiB on all plans**. The
`Total Upload` value is that uncompressed size; the `gzip` value is shown for
reference and is no longer a limit. See the
[changelog](https://developers.cloudflare.com/changelog/post/2026-09-04-increased-worker-size-limit/).

The old "3 MiB free-plan gzip" gate was therefore wrong: once its parser was
fixed (2026-11-12) it went red (gzip above 3072 KiB) while deploys kept succeeding.

## Budgets (`.github/workflows/bundle-size.yml`)

| Env var | Value | Meaning |
|---------|-------|---------|
| `BUNDLE_UPLOAD_WARN_KIB` | 16384 (16 MiB) | Growth budget, ~15% above today. Raise with a note when a justified increase ships. |
| `BUNDLE_UPLOAD_ERROR_KIB` | 65536 (64 MiB) | Cloudflare's uncompressed limit; the job fails above it. |

Gzip is printed in the step summary only. The workflow parses both numbers from
the wrangler line (KiB/MiB/GiB each) and emits `::error::` if the line cannot
be parsed, so the gate cannot go silent again. The job stays `continue-on-error`.

History: the 2026-08-07 measurement was ~11.9 MiB / gzip ~2.78 MiB (~660 modules).

Re-measure after any change that adds server imports:

```bash
cd apps/dashboard
pnpm run build:preview
pnpm exec wrangler deploy --minify --dry-run 2>&1 | grep -iE "Total Upload|gzip:"
```

## How size is controlled

1. **SSR stubs** (`apps/dashboard/vite.config.ts` → `SSR_STUB_PREFIXES` + `chm:ssr-client-only-stub`). Client-only packages resolve to a no-op Proxy on the Worker SSR graph; the client build keeps real packages. **Node/Docker (`BUILD_TARGET=node`) does not stub** (except `@cloudflare/puppeteer`, which is Workers-only).

2. **Thin Polar REST client** (`lib/billing/polar-http.ts` + `polar-webhooks.ts`) replaces `@polar-sh/sdk` on the Worker runtime path (~1.3 MiB raw Speakeasy SDK → small fetch + `standardwebhooks`). Dev script `apps/dashboard/scripts/polar-setup.ts` may still import the SDK.

3. **Do not rely on dynamic `import()` alone** for size. With `no_bundle: true`, every emitted `dist/server/assets/*.js` still counts toward the upload total. Only **removing a package from the server graph** (stub or never import) saves bytes.

## Stubbed on CF Worker (not exhaustive)

| Package | Why safe |
|---------|----------|
| mermaid, cytoscape, katex, dagre, codemirror | Client-only diagrams/editors |
| recharts, @xyflow/react | Client-only charts/graphs |
| streamdown, assistant-ui, json-render/shadcn|react | Lazy agent UI |
| sql-formatter, highlight.js | Client interaction only |
| react-markdown, remark-* | Client markdown cells |
| @cloudflare/puppeteer | PDF fails closed to HTML |
| @dnd-kit/* | Column/dashboard drag is browser-only |
| @opentelemetry/exporter-*, sdk-trace-base, resources, context-async-hooks, semantic-conventions | Opt-in OTEL export; stubbed on the Worker to save size (Node keeps real packages) |

## What still dominates

| Chunk (approx) | Contents | Notes |
|----------------|----------|-------|
| `router-*` (~2.7 MiB raw / ~650 KiB gz) | Route tree + in-process MCP (`@modelcontextprotocol/server`) | Separate `apps/mcp` worker exists; dashboard still mounts `/api/mcp` |
| `analytics.server-*` | Clerk shared + ClickHouse client + residual OTel API | |
| `clerk-client-*` | `@clerk/react` / clerk-js UI | Needed for ClerkProvider SSR shell |
| `dist-*` | AI SDK | Agent server path |
| `data-table-*` | TanStack Table (+ less dnd after stub) | Table SSR shells |
| `query-config-*` | Query configs | Required on server |

## Residual risks / next cuts

- **MCP in dashboard worker**: largest remaining win is routing `/api/mcp` only to `apps/mcp` and dropping `@chm/mcp-server/http` → `createMcpHandler` from the dashboard graph. The MCP cut decision lives in [issue #4282](https://github.com/chmonitor/chmonitor/issues/4282).
- **Clerk client bundle**: hard to stub without breaking auth UI SSR.
- **OTEL on Worker**: export packages are stubbed on Worker; `CHM_OTEL_EXPORTER_URL` only works fully on Node/Docker until headroom allows un-stubbing.
- **PDF**: Browser Rendering via `@cloudflare/puppeteer` is stubbed; use REST Browser Rendering later if PDF is required on the Worker.

## Decision: @opentelemetry/api is NOT fully stubbed

Keep `@opentelemetry/api` (and app code using `SpanStatusCode`) for the no-op path. Only the **export SDK** packages are stubbed on CF. Historical note: stubbing the whole API saved ~0.35% and broke `context.with` — do not reintroduce a full API stub.

## History

| Date | gzip (wrangler) | Notes |
|------|-----------------|-------|
| 2026-06-14 | ~1.82 MiB | Post TanStack Start cutover |
| 2026-08-07 (pre) | ~3.21 MiB | Over the then-enforced 3 MiB gzip limit; preview deploy failed 10027 |
| 2026-08-07 (post stubs+polar) | ~2.78 MiB | Thin Polar + expanded SSR stubs |
| 2026-12-03 | ~3.20 MiB (13.92 MiB uncompressed) | CF removed gzip limits (2026-09-04); gate moved to uncompressed |
