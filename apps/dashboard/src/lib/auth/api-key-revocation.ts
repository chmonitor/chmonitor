/**
 * API-key revocation lookup (plan 165 prototype, UNWIRED).
 *
 * `isApiKeyRevoked(jti)` answers "was this key revoked?" from an injected
 * store, with a short in-isolate cache so a future request-path check is not a
 * D1 roundtrip per request. NOTHING calls it yet: no route, guard or verifier
 * consults it, so runtime behaviour is unchanged. The design (and the open
 * decisions) live in docs/knowledge/api-key-lifecycle.md.
 *
 * Fail-open by design, matching the OSS "no DB → feature absent" convention
 * (see lib/state-backend/config.ts): with no store configured, no jti (a
 * legacy token), or a store error, the key is treated as NOT revoked. A
 * fail-closed posture is a cloud trade-off documented in the note.
 */

import { getPlatformBindings } from '@chm/platform'

/** The minimal registry surface the lookup needs. */
export interface ApiKeyRevocationStore {
  /** true when `jti` exists in the registry and has a non-null revoked_at. */
  isRevoked(jti: string): Promise<boolean>
}

const D1_BINDING_NAME = 'CHM_CLOUD_D1'
// Mirrors SUBJECT_DENY_CACHE_TTL_MS in lib/billing/plan-capability.ts: short
// enough that a revocation takes effect quickly, long enough to absorb bursts.
const REVOCATION_CACHE_TTL_MS = 10_000
const REVOCATION_CACHE_MAX = 500

interface CachedRevocation {
  revoked: boolean
  expires: number
}

const cache = new Map<string, CachedRevocation>()

/**
 * Injection hook (tests, or a future caller with its own store). Pass `null`
 * to simulate "no DB configured". Undefined restores the default resolver.
 */
let storeOverride: ApiKeyRevocationStore | null | undefined

export function configureApiKeyRevocationStore(
  store: ApiKeyRevocationStore | null
): void {
  storeOverride = store
  cache.clear()
}

/** Test-only: restore the default resolver and drop cached decisions. */
export function __resetApiKeyRevocationForTests(): void {
  storeOverride = undefined
  cache.clear()
}

/**
 * D1-backed store (stub): reads `api_keys.revoked_at`. The `api_keys` table
 * does not exist yet — its migration belongs to the follow-up build plan — so
 * this implementation is intentionally unexercised outside tests.
 */
export function createD1ApiKeyRevocationStore(
  db: D1Database
): ApiKeyRevocationStore {
  return {
    async isRevoked(jti: string): Promise<boolean> {
      const row = await db
        .prepare('SELECT revoked_at FROM api_keys WHERE jti = ?1')
        .bind(jti)
        .first<{ revoked_at: number | null }>()
      return row?.revoked_at != null
    },
  }
}

function resolveStore(): ApiKeyRevocationStore | null {
  if (storeOverride !== undefined) return storeOverride
  try {
    const db = getPlatformBindings().getD1Database(D1_BINDING_NAME)
    return db ? createD1ApiKeyRevocationStore(db) : null
  } catch {
    // Not on Cloudflare / no bindings: the registry is absent (OSS default).
    return null
  }
}

function cacheRevocation(jti: string, revoked: boolean, now: number): void {
  if (cache.size >= REVOCATION_CACHE_MAX) {
    for (const [key, entry] of cache) {
      if (entry.expires <= now) cache.delete(key)
    }
    // Still full: drop the oldest entry (Map keeps insertion order).
    if (cache.size >= REVOCATION_CACHE_MAX) {
      const oldest = cache.keys().next().value
      if (oldest !== undefined) cache.delete(oldest)
    }
  }
  cache.set(jti, { revoked, expires: now + REVOCATION_CACHE_TTL_MS })
}

/**
 * Has the key with this `jti` been revoked? Fail-open: `false` when there is
 * no registry (no D1), no `jti` (legacy token), or the lookup throws. Results
 * are cached per jti for 10s, so a revocation takes effect within that window
 * (per isolate).
 */
export async function isApiKeyRevoked(
  jti: string,
  now = Date.now()
): Promise<boolean> {
  if (!jti) return false

  const hit = cache.get(jti)
  if (hit && hit.expires > now) return hit.revoked

  const store = resolveStore()
  if (!store) return false

  let revoked: boolean
  try {
    revoked = await store.isRevoked(jti)
  } catch {
    // Fail open; errors are never cached, so recovery is immediate.
    return false
  }
  cacheRevocation(jti, revoked, now)
  return revoked
}
