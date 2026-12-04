/**
 * Settings the health sweep reads once for the whole deployment: the digest
 * window, the log alert level and the PeerDB log alert settings (#4446). They
 * are saved under the single-tenant owner `''`, the row the sweep reads, never
 * under the caller's user id.
 */

import { isCloudModeServer } from '@/lib/cloud/cloud-mode'
import {
  requiresSignInForWrite,
  resolveConfigOwner,
} from '@/lib/health/alert-routing-auth'

/** False in cloud mode: there the operator sets these values, not a tenant. */
export function instanceSettingsEditable(): boolean {
  return !isCloudModeServer()
}

function refusal(message: string, status: number): Response {
  return Response.json({ success: false, error: { message } }, { status })
}

/**
 * Run after the route's `settings` write permission check. Cloud refuses every
 * caller. Self-hosted with Clerk also needs a signed-in session, so an API key
 * alone cannot change what the whole instance sends.
 */
export async function refuseInstanceSettingsWrite(
  request: Request,
  setting: string
): Promise<Response | null> {
  if (!instanceSettingsEditable()) {
    return refusal(
      `${setting}: set by the operator and read-only in cloud mode.`,
      403
    )
  }
  const caller = await resolveConfigOwner(request, 'user')
  if (caller instanceof Response) return caller
  if (requiresSignInForWrite(caller)) {
    return refusal(`Sign in to edit ${setting.toLowerCase()}.`, 401)
  }
  return null
}
