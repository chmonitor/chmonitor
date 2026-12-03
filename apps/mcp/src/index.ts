/**
 * Standalone Cloudflare Worker for the MCP endpoint.
 *
 * Split out of the main dashboard worker because @modelcontextprotocol/server +
 * lib/mcp/tools accounted for ~390 KB of the main bundle. Cloudflare Workers
 * Routes deliver dash.chmonitor.dev/api/mcp* + /api/v1/mcp/info* to this
 * worker directly; the dashboard worker never sees those paths in production.
 *
 * All transport/auth/CORS glue lives in @chm/mcp-server/http so this Worker and
 * the in-process route (apps/dashboard/src/routes/api/mcp.ts) share one
 * implementation and cannot drift.
 *
 * Bindings: shares ClickHouse env vars + CHM_API_KEY_SECRET secret, plus the
 * optional CLERK_SECRET_KEY for Clerk OAuth token verification. No KV/D1/R2 —
 * MCP tools only query ClickHouse over HTTP.
 */

import {
  corsPreflight,
  handleMcp,
  handleMcpInfo,
  handleProtectedResourceMetadata,
  type McpPlanCheck,
  normalizePath,
  withCors,
} from '@chm/mcp-server/http'
import { createIpRateLimitCheck } from '@chm/mcp-server/rate-limit'

// Per-IP guard (#2728) — parity with the dashboard route's #2704 limiter, which
// this Worker bypassed entirely (Workers Routes deliver /api/mcp* here first).
// The CHM_RATE_LIMIT_MCP unsafe binding (wrangler.toml) is authoritative when
// present; otherwise a per-isolate bucket enforces RATE_LIMIT_MCP_PER_MIN.
const checkMcpRateLimit = createIpRateLimitCheck({
  bindingName: 'CHM_RATE_LIMIT_MCP',
})

// Cloud mode (CHM_CLOUD_MODE / CHM_DEPLOYMENT_MODE=cloud) gates MCP on the
// caller's plan. This Worker has no billing store, so it cannot resolve a plan
// and fails closed; self-hosted deployments are unaffected.
const planCheck: McpPlanCheck = async () => {
  const env = process.env
  const flag = (env.CHM_CLOUD_MODE ?? '').trim().toLowerCase()
  const cloud =
    ['true', '1', 'yes', 'on', 'cloud'].includes(flag) ||
    (flag === '' &&
      (env.CHM_DEPLOYMENT_MODE ?? '').trim().toLowerCase() === 'cloud')
  if (!cloud) return null
  return withCors(
    Response.json(
      {
        error: {
          code: 'plan_capability_required',
          message:
            'MCP access could not be verified for this plan. MCP plan verification is unavailable on this deployment.',
        },
      },
      { status: 402 }
    )
  )
}

export default {
  async fetch(request: Request): Promise<Response> {
    try {
      const pathname = normalizePath(new URL(request.url).pathname)

      // CORS preflight: respond before auth so browsers can complete the dance.
      if (request.method === 'OPTIONS') return corsPreflight()

      // Rate limit (#2728): injected per-IP guard, checked inside the handlers
      // before auth — parity with the dashboard route's #2704 guard, which this
      // Worker bypassed entirely (Workers Routes deliver /api/mcp* here first).
      if (pathname === '/api/mcp') {
        return await handleMcp(request, {
          rateLimitCheck: checkMcpRateLimit,
          planCheck,
        })
      }
      if (pathname === '/api/v1/mcp/info') {
        if (request.method !== 'GET') {
          return withCors(new Response('Method Not Allowed', { status: 405 }))
        }
        // Static tools/resources metadata (names only, no secrets, no
        // ClickHouse access) — public, matching the dashboard's own public
        // `/api/v1/mcp/info` route (which calls buildServerInfo() with no
        // auth gate) and the `mcp` feature's `public` access in
        // `/api/v1/config`. Only the actual MCP protocol endpoint
        // (`/api/mcp`) stays authenticated.
        return await handleMcpInfo(request, {
          rateLimitCheck: checkMcpRateLimit,
          authenticate: async () => null,
        })
      }
      // OAuth discovery (RFC 9728). In production dash.chmonitor.dev/.well-known/*
      // is served by the dashboard worker; this keeps the MCP worker
      // self-contained when deployed on its own domain.
      if (pathname === '/.well-known/oauth-protected-resource') {
        if (request.method !== 'GET') {
          return withCors(new Response('Method Not Allowed', { status: 405 }))
        }
        return handleProtectedResourceMetadata(request)
      }

      return withCors(new Response('Not Found', { status: 404 }))
    } catch {
      // handleMcp/handleMcpInfo already catch internally; this guards the router
      // itself (URL parsing) so the Worker never returns a CORS-less 1101.
      return withCors(new Response('Internal Server Error', { status: 500 }))
    }
  },
}
