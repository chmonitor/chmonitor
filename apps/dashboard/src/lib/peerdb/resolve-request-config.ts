/**
 * Resolve the PeerDB config a proxy request should use — either a per-user
 * connection's stored config (`?connection=<id>`) or the env-wide default.
 *
 * Server-only (imports the D1/Postgres connection store + Clerk auth). Runs in
 * the same Cloudflare Workers runtime as `api/v1/user-connections.ts`, which
 * already resolves user credentials this way.
 *
 * Fail-closed: a `?connection=<id>` that can't be resolved (not signed in, not
 * owned, no PeerDB link, or user-connection storage disabled) returns `null`,
 * so the caller reports not-configured and never leaks whether the connection
 * exists. `store.getCredentials(userId, id)` is scoped to the signed-in user,
 * so ownership is enforced by the query itself.
 */

import {
  envPeerDBConfig,
  PEERDB_CONNECTION_PARAM,
  type PeerDBUpstreamConfig,
  peerdbConfigFromCredentials,
} from './peerdb-auth'
import { validateHostUrl } from '@/lib/browser-connections/host-url'
import { resolveConnectionUserId } from '@/lib/connection-store/auth'
import { resolveConnectionStore } from '@/lib/connection-store/resolve-store'
import { getUserConnectionsServerConfig } from '@/lib/connection-store/server-feature'

export { PEERDB_CONNECTION_PARAM }

export async function resolvePeerDBRequestConfig(
  request: Request,
  bindings: Record<string, string | undefined>
): Promise<PeerDBUpstreamConfig | null> {
  const connectionId = new URL(request.url).searchParams.get(
    PEERDB_CONNECTION_PARAM
  )

  // No selector → env-wide config (unchanged from today).
  // The operator URL is trusted, so its upstream calls may follow redirects.
  if (!connectionId) {
    const env = envPeerDBConfig(bindings)
    return env && { ...env, followRedirects: true }
  }

  // Per-connection: read the PeerDB link from the owner's encrypted envelope.
  if (!getUserConnectionsServerConfig().dbStorageEnabled) return null
  try {
    const userId = await resolveConnectionUserId(request)
    const store = await resolveConnectionStore()
    const creds = await store.getCredentials(userId, connectionId)
    if (!creds) return null
    const config = peerdbConfigFromCredentials(creds)
    if (!config) return null
    // The stored URL was validated at save time only; re-validate at use time
    // (DNS can change). The env-wide URL is operator-set and stays unchecked.
    if (await validateHostUrl(config.baseUrl)) return null
    // A saved URL was validated for one host only: refuse redirects.
    return { ...config, followRedirects: false }
  } catch {
    // Unauthorized / store error / lookup miss all fail closed.
    return null
  }
}
