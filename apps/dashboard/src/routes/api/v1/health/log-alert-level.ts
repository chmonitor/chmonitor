/**
 * Log alert level settings (#4445)
 *
 *   GET /api/v1/health/log-alert-level — the effective minimum text_log level
 *   PUT /api/v1/health/log-alert-level — save it (Fatal | Critical | Error | Warning)
 *
 * Same owner and auth model as `alert-digest.ts`: GET is public (a level name,
 * nothing secret), PUT needs the `settings` write permission and, in cloud, a
 * signed-in owner. With no alert state backend a PUT returns 501 and the
 * `alerts.yaml` or `HEALTH_LOG_ALERT_MIN_LEVEL` value keeps applying.
 */

import { createFileRoute } from '@tanstack/react-router'

import {
  DEFAULT_LOG_ALERT_LEVEL,
  getEnvLogAlertLevel,
  LOG_ALERT_LEVELS,
  parseLogAlertLevel,
} from '@/lib/alerting/log-alert-level'
import { authorizeFeatureRequest } from '@/lib/feature-permissions/server'
import {
  requiresSignInForWrite,
  resolveConfigOwner,
  SINGLE_TENANT_OWNER_ID,
} from '@/lib/health/alert-routing-auth'
import {
  getLogAlertLevel,
  resolveLogAlertLevel,
  setLogAlertLevel,
} from '@/lib/health/log-alert-level-store'
import { noBackendOrWriteFailedMessage } from '@/lib/health/no-backend-message'

function jsonError(message: string, status: number): Response {
  return Response.json({ success: false, error: { message } }, { status })
}

async function handleGet(request: Request): Promise<Response> {
  const owner = await resolveConfigOwner(request, 'user')
  const ownerId = owner instanceof Response ? SINGLE_TENANT_OWNER_ID : owner
  const [row, effective] = await Promise.all([
    getLogAlertLevel(ownerId),
    resolveLogAlertLevel(ownerId),
  ])
  return Response.json(
    {
      success: true,
      level: effective.level,
      source: effective.source,
      hasRow: row !== null,
      envLevel: getEnvLogAlertLevel(),
      defaultLevel: DEFAULT_LOG_ALERT_LEVEL,
      levels: LOG_ALERT_LEVELS,
    },
    { status: 200 }
  )
}

async function handlePut(request: Request): Promise<Response> {
  const permissionResponse = await authorizeFeatureRequest(
    { feature: 'settings', defaultAccess: 'authenticated', operation: 'write' },
    request,
    { allowAgentBearerToken: true }
  )
  if (permissionResponse) return permissionResponse

  const ownerId = await resolveConfigOwner(request, 'user')
  if (ownerId instanceof Response) return ownerId
  if (requiresSignInForWrite(ownerId)) {
    return jsonError('Sign in to edit the log alert level.', 401)
  }

  let body: { level?: unknown }
  try {
    body = (await request.json()) as { level?: unknown }
  } catch {
    return jsonError('Request body must be valid JSON', 400)
  }

  const level = parseLogAlertLevel(body?.level)
  if (!level) {
    return jsonError(
      `"level" must be one of ${LOG_ALERT_LEVELS.join(', ')}`,
      400
    )
  }

  const saved = await setLogAlertLevel(ownerId, level)
  if (!saved) {
    return jsonError(
      noBackendOrWriteFailedMessage('Log alert level storage'),
      501
    )
  }
  return Response.json({ success: true, level: saved }, { status: 200 })
}

export const Route = createFileRoute('/api/v1/health/log-alert-level')({
  server: {
    handlers: {
      GET: async ({ request }) => handleGet(request),
      PUT: async ({ request }) => handlePut(request),
    },
  },
})

// Exported for unit tests only.
export { handleGet as __handleGetForTests, handlePut as __handlePutForTests }
