/**
 * Browser connection session tokens.
 * POST /api/v1/browser-connections/sessions
 */

import { createFileRoute } from '@tanstack/react-router'

import { createValidationError } from '@/lib/api/error-handler'
import {
  checkRateLimitDurable,
  clientIpKey,
  getBrowserConnectionRateLimitPerMin,
  RATE_LIMIT_BINDING_BROWSER_CONN,
  rateLimitResponse,
} from '@/lib/api/rate-limiter'
import {
  hasValidChmApiKey,
  isAuthenticatedRequest,
  jsonError,
} from '@/lib/auth/api-guard'
import { isClerkAuthProvider } from '@/lib/auth/provider'
import { validateHostUrl } from '@/lib/browser-connections/host-url'
import { isCloudModeServer } from '@/lib/cloud/cloud-mode'
import { queryConnection } from '@/lib/connection-query/connection-client'
import { toSessionPayload } from '@/lib/connection-query/resolve-credentials'
import { createConnectionSession } from '@/lib/connection-sessions/store'
import {
  connectionFingerprint,
  SESSION_TTL_MS,
} from '@/lib/connection-sessions/types'
import { isEncryptionConfigured } from '@/lib/connection-store/crypto'
import { resolveUserId } from '@/lib/conversation-store/auth'

const ROUTE_CONTEXT = {
  route: '/api/v1/browser-connections/sessions',
  method: 'POST',
} as const

/**
 * IP-keyed rate limit guard (#2978). This route is unauthenticated and dials
 * an attacker-supplied host (`queryConnection` → SELECT 1) plus an encrypt +
 * session-store write on every success. Same `checkRateLimitDurable` pattern
 * as `/api/mcp` (routes/api/mcp.ts), keyed distinctly
 * (`browser-conn-sessions:ip:`) from the sibling `/browser-connections/test`
 * route so a burst against one doesn't consume the other's budget.
 */
async function checkBrowserConnSessionsRateLimit(
  request: Request
): Promise<Response | null> {
  const rl = await checkRateLimitDurable(
    `browser-conn-sessions:ip:${clientIpKey(request)}`,
    getBrowserConnectionRateLimitPerMin(),
    RATE_LIMIT_BINDING_BROWSER_CONN
  )
  return rl.allowed ? null : rateLimitResponse(rl.retryAfterSec)
}

interface SessionRequest {
  host: string
  user: string
  password: string
}

/**
 * The user a minted session token belongs to, or null when this request has
 * no per-user identity to bind.
 *
 * A browser-connection session token is a bearer credential for stored
 * ClickHouse credentials, so in cloud mode (where this route already requires
 * sign-in) it is bound to the signed-in Clerk user. Self-hosted keeps the
 * anonymous flow, and a `chm_` API-key caller (or a non-Clerk provider) has no
 * Clerk user id, so both keep the previous unowned behaviour.
 */
async function resolveSessionOwner(request: Request): Promise<string | null> {
  if (!isCloudModeServer()) return null
  if (!isClerkAuthProvider()) return null
  if (await hasValidChmApiKey(request)) return null
  return (await resolveUserId(request)) || null
}

async function handlePost(request: Request): Promise<Response> {
  // Cloud only: self-hosted visitors keep using browser connections anonymously.
  if (isCloudModeServer() && !(await isAuthenticatedRequest(request))) {
    return jsonError('Authentication required', 401)
  }

  // Cheap, no-socket check first: don't spend a rate-limit bucket token on a
  // request this deployment can never service anyway.
  if (!isEncryptionConfigured()) {
    return Response.json(
      {
        success: false,
        error: {
          type: 'configuration',
          message:
            'CHM_USER_CONNECTIONS_ENCRYPTION_KEY must be configured for connection sessions',
        },
      },
      { status: 503 }
    )
  }

  // Rate limit BEFORE any outbound work (queryConnection below).
  const limited = await checkBrowserConnSessionsRateLimit(request)
  if (limited) return limited

  let body: Partial<SessionRequest>
  try {
    body = (await request.json()) as Partial<SessionRequest>
  } catch {
    return createValidationError(
      'Request body must be valid JSON',
      ROUTE_CONTEXT
    )
  }

  const { host, user, password } = body
  if (!host || typeof host !== 'string') {
    return createValidationError('Missing required field: host', ROUTE_CONTEXT)
  }
  if (!user || typeof user !== 'string') {
    return createValidationError('Missing required field: user', ROUTE_CONTEXT)
  }
  if (typeof password !== 'string') {
    return createValidationError(
      'Missing required field: password',
      ROUTE_CONTEXT
    )
  }

  const ssrfError = await validateHostUrl(host)
  if (ssrfError) {
    return createValidationError(ssrfError, ROUTE_CONTEXT)
  }

  const credentials = { host, user, password }

  try {
    await queryConnection(credentials, 'SELECT 1')
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Connection failed'
    return Response.json(
      { success: false, error: { message } },
      { status: 400 }
    )
  }

  const payload = toSessionPayload(credentials)
  const session = await createConnectionSession(
    payload,
    await resolveSessionOwner(request)
  )

  return Response.json({
    success: true,
    data: {
      sessionToken: session.token,
      expiresAt: session.expiresAt,
      ttlMs: SESSION_TTL_MS,
      fingerprint: connectionFingerprint(credentials),
    },
  })
}

export const Route = createFileRoute('/api/v1/browser-connections/sessions')({
  server: {
    handlers: {
      POST: async ({ request }) => handlePost(request),
    },
  },
})

// Exported for unit tests only.
export {
  handlePost as __handlePostForTests,
  checkBrowserConnSessionsRateLimit as __checkBrowserConnSessionsRateLimitForTests,
}
