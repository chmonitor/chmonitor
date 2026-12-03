import { createFileRoute } from '@tanstack/react-router'

import {
  corsPreflight,
  handleMcp,
  type McpPlanCheck,
  setFindingsProvider,
  withCors,
} from '@chm/mcp-server/http'
import {
  checkRateLimitDurable,
  clientIpKey,
  getMcpRateLimitPerMin,
  RATE_LIMIT_BINDING_MCP,
  rateLimitResponse,
} from '@/lib/api/rate-limiter'
import { requirePlanCapabilityForSubject } from '@/lib/billing/plan-capability'
import { getCurrentFindings } from '@/lib/health/current-findings'

// `get_current_findings` reads the same snapshot as GET /api/v1/health/findings.
// Injected because @chm/mcp-server cannot import from apps/*.
setFindingsProvider(getCurrentFindings)

/**
 * In-process MCP endpoint.
 *
 * Transport/auth/CORS live in `@chm/mcp-server/http`, shared with the standalone
 * Cloudflare MCP Worker (`apps/mcp`). Each method forwards the Web `Request` to
 * `handleMcp`; OPTIONS answers CORS preflight so cross-origin MCP clients work
 * against the in-process route too (parity with the Worker).
 *
 * Plan gate: every verb requires the `api_mcp_access` capability (Max / Enterprise).
 * The owner is the verified bearer identity (API-key `sub` / OAuth subject), not
 * a browser session. In cloud mode it fails closed when the owner cannot be
 * resolved; self-hosted deployments are never gated. See
 * lib/billing/plan-capability.ts.
 *
 * Rate limiting (#2704): reuses the same `checkRateLimitDurable` pattern already
 * guarding the agent's SQL-executing route (routes/api/v1/agent.ts) — /api/mcp
 * exposes the same class of capability (arbitrary read-only SQL via the `query`
 * tool, plus 10 other ClickHouse-querying tools) over a differently-authenticated
 * transport. Checked per-IP, before auth, on every verb: the resolved identity
 * (API-key `sub` / Clerk user id) is only known inside `defaultAuthenticator`,
 * which lives in the SDK-free `@chm/mcp-server` package (shared with the
 * standalone apps/mcp Worker and forbidden by dependency-cruiser from depending
 * on any apps/* package), so it cannot reuse this app's rate limiter. An
 * IP-keyed check still bounds the exact abuse the issue calls out — unthrottled
 * `tools/call` bursts, including the `CHM_MCP_PUBLIC=true` anonymous mode.
 */
async function checkMcpRateLimit(request: Request): Promise<Response | null> {
  const ip = clientIpKey(request)
  const rl = await checkRateLimitDurable(
    `mcp:ip:${ip}`,
    getMcpRateLimitPerMin(),
    RATE_LIMIT_BINDING_MCP
  )
  return rl.allowed ? null : withCors(rateLimitResponse(rl.retryAfterSec))
}

const planCheck: McpPlanCheck = (_request, identity) =>
  requirePlanCapabilityForSubject('api_mcp_access', identity?.subject ?? null)

export const Route = createFileRoute('/api/mcp')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const limited = await checkMcpRateLimit(request)
        if (limited) return limited
        return handleMcp(request, { planCheck })
      },
      GET: async ({ request }) => {
        const limited = await checkMcpRateLimit(request)
        if (limited) return limited
        return handleMcp(request, { planCheck })
      },
      DELETE: async ({ request }) => {
        const limited = await checkMcpRateLimit(request)
        if (limited) return limited
        return handleMcp(request, { planCheck })
      },
      OPTIONS: () => corsPreflight(),
    },
  },
})

// Exported for unit tests (`__tests__/mcp-rate-limit.test.ts`), which exercise
// this guard directly rather than routing through the TanStack Router.
export { checkMcpRateLimit as __checkMcpRateLimitForTests }
