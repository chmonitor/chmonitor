/**
 * Owner resolution for browser-connection session tokens.
 *
 * A session token is a bearer credential for stored ClickHouse credentials,
 * so in cloud mode it is bound to the signed-in Clerk user that minted it.
 * Shared by every route that mints or resolves one.
 */

import { hasValidChmApiKey } from '@/lib/auth/api-guard'
import { isClerkAuthProvider } from '@/lib/auth/provider'
import { isCloudModeServer } from '@/lib/cloud/cloud-mode'
import { resolveUserId } from '@/lib/conversation-store/auth'

/**
 * The user a session token must belong to, or null when this request has no
 * per-user identity to check against.
 *
 * In cloud mode (where these routes already require sign-in) a token resolved
 * for a signed-in Clerk user must have been minted by that same user, so a
 * leaked token is useless to anyone else. Self-hosted keeps the anonymous
 * flow, and a `chm_` API-key caller (or a non-Clerk provider) has no Clerk
 * user id, so both keep the previous unowned behaviour.
 */
export async function resolveSessionOwner(
  request: Request
): Promise<string | null> {
  if (!isCloudModeServer()) return null
  if (!isClerkAuthProvider()) return null
  if (await hasValidChmApiKey(request)) return null
  return (await resolveUserId(request)) || null
}
