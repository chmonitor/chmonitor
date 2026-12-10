/**
 * PeerDB alert rules CRUD (#3699)
 * GET    /api/v1/health/peerdb-rules        — list rules (DB + alerts.yaml)
 * POST   /api/v1/health/peerdb-rules        — create (no `id`) or update a rule
 * DELETE /api/v1/health/peerdb-rules?id=... — delete a rule
 * PUT    /api/v1/health/peerdb-rules        — save the log-alert settings
 *                                             ({ logLevel, spikeCount })
 * DELETE /api/v1/health/peerdb-rules?settings=log-alert — reset them to env
 *                                             / defaults
 * GET also returns `logSettings`: the effective values and where each came from.
 *
 * Rule access mirrors `maint-windows.ts`: GET rides the global /api/v1 gate
 * (signed-in only in cloud mode), writes self-enforce the `settings` write
 * permission, and a deployment without Clerk resolves the OSS single-tenant
 * caller (`''`). Rule storage is instance-level, not per caller: the cron
 * sweep reads the rules once for the whole deployment under
 * `SINGLE_TENANT_OWNER_ID` (`lib/health/server-sweep.ts`), so a rule saved by a
 * signed-in user still applies to scheduled checks. Declarative
 * (`alerts.yaml`/env) rules are read-only here: edit the file instead.
 *
 * The log-alert settings are not per owner either: they are an instance
 * setting (`lib/health/instance-settings.ts`), read-only in cloud.
 */

import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'

import { authorizeFeatureRequest } from '@/lib/feature-permissions/server'
import {
  resolveConfigOwner,
  SINGLE_TENANT_OWNER_ID,
} from '@/lib/health/alert-routing-auth'
import {
  instanceSettingsEditable,
  refuseInstanceSettingsWrite,
} from '@/lib/health/instance-settings'
import { noBackendOrWriteFailedMessage } from '@/lib/health/no-backend-message'
import { peerDBRuleFieldsSchema } from '@/lib/peerdb/alert-rules'
import {
  deletePeerDBRule,
  listPeerDBRules,
  savePeerDBRule,
} from '@/lib/peerdb/alert-rules-store'
import { peerDBLogAlertSettingsSchema } from '@/lib/peerdb/log-alert-settings'
import {
  getPeerDBLogAlertSettings,
  resetPeerDBLogAlertSettings,
  savePeerDBLogAlertSettings,
} from '@/lib/peerdb/log-alert-settings-store'

function jsonError(message: string, status: number): Response {
  return Response.json(
    { success: false, error: { type: 'validation', message } },
    { status }
  )
}

const SaveRuleSchema = z.intersection(
  peerDBRuleFieldsSchema,
  z.object({
    id: z.string().min(1).max(128).optional(),
    muteUntil: z.number().int().nonnegative().nullable().default(null),
  })
)

async function authorizeWrite(request: Request): Promise<Response | null> {
  return authorizeFeatureRequest(
    { feature: 'settings', defaultAccess: 'authenticated', operation: 'write' },
    request,
    { allowAgentBearerToken: true }
  )
}

async function isDeclarative(ownerId: string, id: string): Promise<boolean> {
  const rules = await listPeerDBRules(ownerId)
  return rules.some((r) => r.id === id && r.source !== 'd1')
}

async function handleGet(request: Request): Promise<Response> {
  // Access is still resolved per caller (cloud needs a session); the rule rows
  // themselves are instance-level, so they are read from the sweep's owner.
  const caller = await resolveConfigOwner(request, 'billing')
  if (caller instanceof Response) return caller
  const [rules, logSettings] = await Promise.all([
    listPeerDBRules(SINGLE_TENANT_OWNER_ID),
    getPeerDBLogAlertSettings(SINGLE_TENANT_OWNER_ID),
  ])
  return Response.json({
    success: true,
    rules,
    logSettings,
    logSettingsEditable: instanceSettingsEditable(),
  })
}

async function handlePutSettings(request: Request): Promise<Response> {
  const denied = await authorizeWrite(request)
  if (denied) return denied
  const refused = await refuseInstanceSettingsWrite(
    request,
    'PeerDB log alert settings'
  )
  if (refused) return refused

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return jsonError('Request body must be valid JSON', 400)
  }
  const parsed = peerDBLogAlertSettingsSchema.safeParse(body)
  if (!parsed.success) {
    return jsonError(
      `Invalid request body: ${parsed.error.issues.map((i) => i.message).join(', ')}`,
      400
    )
  }
  const logSettings = await savePeerDBLogAlertSettings(
    SINGLE_TENANT_OWNER_ID,
    parsed.data
  )
  if (!logSettings) {
    return jsonError(
      noBackendOrWriteFailedMessage('PeerDB log alert settings storage'),
      501
    )
  }
  return Response.json({ success: true, logSettings })
}

async function handlePost(request: Request): Promise<Response> {
  const denied = await authorizeWrite(request)
  if (denied) return denied

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return jsonError('Request body must be valid JSON', 400)
  }
  const parsed = SaveRuleSchema.safeParse(body)
  if (!parsed.success) {
    return jsonError(
      `Invalid request body: ${parsed.error.issues.map((i) => i.message).join(', ')}`,
      400
    )
  }

  const caller = await resolveConfigOwner(request, 'billing')
  if (caller instanceof Response) return caller
  const { id, ...fields } = parsed.data
  if (id && (await isDeclarative(SINGLE_TENANT_OWNER_ID, id))) {
    return jsonError('This rule is defined in alerts.yaml; edit the file', 409)
  }
  try {
    const rule = await savePeerDBRule(SINGLE_TENANT_OWNER_ID, {
      ...fields,
      id: id ?? crypto.randomUUID(),
    })
    return Response.json({ success: true, rule }, { status: id ? 200 : 201 })
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : 'Failed to save PeerDB rule',
      500
    )
  }
}

async function handleDelete(request: Request): Promise<Response> {
  const denied = await authorizeWrite(request)
  if (denied) return denied

  const params = new URL(request.url).searchParams
  const id = params.get('id')
  const resetSettings = params.get('settings') === 'log-alert'
  if (!id && !resetSettings)
    return jsonError('Missing "id" query parameter', 400)

  if (resetSettings) {
    const refused = await refuseInstanceSettingsWrite(
      request,
      'PeerDB log alert settings'
    )
    if (refused) return refused
    if (!(await resetPeerDBLogAlertSettings(SINGLE_TENANT_OWNER_ID))) {
      return jsonError(
        noBackendOrWriteFailedMessage('PeerDB log alert settings storage'),
        501
      )
    }
    return Response.json({
      success: true,
      logSettings: await getPeerDBLogAlertSettings(SINGLE_TENANT_OWNER_ID),
    })
  }
  if (!id) return jsonError('Missing "id" query parameter', 400)
  const caller = await resolveConfigOwner(request, 'billing')
  if (caller instanceof Response) return caller
  if (await isDeclarative(SINGLE_TENANT_OWNER_ID, id)) {
    return jsonError('This rule is defined in alerts.yaml; edit the file', 409)
  }
  try {
    await deletePeerDBRule(SINGLE_TENANT_OWNER_ID, id)
    return Response.json({ success: true })
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : 'Failed to delete PeerDB rule',
      500
    )
  }
}

export const Route = createFileRoute('/api/v1/health/peerdb-rules')({
  server: {
    handlers: {
      GET: async ({ request }) => handleGet(request),
      POST: async ({ request }) => handlePost(request),
      PUT: async ({ request }) => handlePutSettings(request),
      DELETE: async ({ request }) => handleDelete(request),
    },
  },
})

// Exported for unit tests only.
export {
  handleGet as __handleGetForTests,
  handlePost as __handlePostForTests,
  handlePutSettings as __handlePutSettingsForTests,
  handleDelete as __handleDeleteForTests,
}
