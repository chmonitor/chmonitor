/**
 * Notification limits (#4444)
 *
 *   GET /api/v1/health/notification-limits — saved, inherited and effective
 *   PUT /api/v1/health/notification-limits — save
 *       ({ maxPerDestination, backoffMaxMinutes }; `null` = use the server value)
 *
 * An instance setting (see `lib/health/instance-settings.ts`): GET is public
 * (two numbers), PUT needs the `settings` write permission on self-hosted and
 * is refused in cloud. With no alert state backend a PUT returns 501 and
 * `alerts.yaml` / env keep applying.
 */

import { createFileRoute } from '@tanstack/react-router'

import { authorizeFeatureRequest } from '@/lib/feature-permissions/server'
import { SINGLE_TENANT_OWNER_ID } from '@/lib/health/alert-routing-auth'
import { resolveRepeatConfig } from '@/lib/health/declarative/repeat'
import {
  instanceSettingsEditable,
  refuseInstanceSettingsWrite,
} from '@/lib/health/instance-settings'
import { noBackendOrWriteFailedMessage } from '@/lib/health/no-backend-message'
import {
  applySavedLimits,
  deliveryLimitsOf,
  notificationLimitsSchema,
} from '@/lib/health/notification-limits'
import {
  getNotificationLimits,
  setNotificationLimits,
} from '@/lib/health/notification-limits-store'

function jsonError(message: string, status: number): Response {
  return Response.json({ success: false, error: { message } }, { status })
}

async function handleGet(): Promise<Response> {
  const [saved, repeat] = await Promise.all([
    getNotificationLimits(SINGLE_TENANT_OWNER_ID),
    // No rule ids: these two limits are not per rule.
    resolveRepeatConfig([]),
  ])
  return Response.json({
    success: true,
    saved: saved ?? { maxPerDestination: null, backoffMaxMinutes: null },
    inherited: deliveryLimitsOf(repeat),
    effective: deliveryLimitsOf(applySavedLimits(repeat, saved)),
    editable: instanceSettingsEditable(),
  })
}

async function handlePut(request: Request): Promise<Response> {
  const permissionResponse = await authorizeFeatureRequest(
    { feature: 'settings', defaultAccess: 'authenticated', operation: 'write' },
    request,
    { allowAgentBearerToken: true }
  )
  if (permissionResponse) return permissionResponse
  const refused = await refuseInstanceSettingsWrite(
    request,
    'Notification limits'
  )
  if (refused) return refused

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return jsonError('Request body must be valid JSON', 400)
  }
  const parsed = notificationLimitsSchema.safeParse(body)
  if (!parsed.success) {
    return jsonError(
      `Invalid request body: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ')}`,
      400
    )
  }

  const saved = await setNotificationLimits(SINGLE_TENANT_OWNER_ID, parsed.data)
  if (!saved) {
    return jsonError(
      noBackendOrWriteFailedMessage('Notification limits storage'),
      501
    )
  }
  return Response.json({ success: true, saved })
}

export const Route = createFileRoute('/api/v1/health/notification-limits')({
  server: {
    handlers: {
      GET: async () => handleGet(),
      PUT: async ({ request }) => handlePut(request),
    },
  },
})

// Exported for unit tests only.
export { handleGet as __handleGetForTests, handlePut as __handlePutForTests }
