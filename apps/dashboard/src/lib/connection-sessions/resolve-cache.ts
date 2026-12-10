/**
 * Short-lived memo for resolved connection credentials.
 *
 * Every chart/table request for a browser or database connection re-reads the
 * session row from D1 and AES-decrypts it, so a page with ~15 charts repeats
 * the same read + decrypt per refresh. This cache collapses those duplicates
 * within a short window.
 *
 * 30s is the revocation delay ceiling: a revoked session or connection can
 * still resolve from the cache until its entry expires. Do not raise
 * `RESOLVE_CACHE_TTL_MS` without a product decision.
 */

export const RESOLVE_CACHE_TTL_MS = 30_000

/** Bounded so a long-lived isolate cannot grow this map without limit. */
const RESOLVE_CACHE_MAX_ENTRIES = 500

interface ResolveCacheEntry {
  expiresAt: number
  value: Promise<unknown>
}

const resolveCache = new Map<string, ResolveCacheEntry>()

/**
 * Return the cached promise for `key`, or start `load` and cache its promise.
 *
 * Concurrent callers share one in-flight load. A rejected load is evicted so
 * the next caller retries instead of being served a failure.
 */
export function cachedResolve<T>(
  key: string,
  load: () => Promise<T>
): Promise<T> {
  const now = Date.now()
  const cached = resolveCache.get(key)
  if (cached && cached.expiresAt > now) {
    return cached.value as Promise<T>
  }

  const value = load()
  // Delete first so a refreshed key re-enters the eviction order as newest.
  resolveCache.delete(key)
  resolveCache.set(key, { expiresAt: now + RESOLVE_CACHE_TTL_MS, value })

  value.catch(() => {
    // Only drop this entry if a newer load has not already replaced it.
    if (resolveCache.get(key)?.value === value) resolveCache.delete(key)
  })

  while (resolveCache.size > RESOLVE_CACHE_MAX_ENTRIES) {
    const oldest = resolveCache.keys().next().value
    if (oldest === undefined) break
    resolveCache.delete(oldest)
  }

  return value
}

/**
 * Drop every entry whose key starts with `prefix`, or the whole cache when no
 * prefix is given. Call after revoking a session or connection.
 */
export function clearResolveCache(prefix?: string): void {
  if (prefix === undefined) {
    resolveCache.clear()
    return
  }
  for (const key of resolveCache.keys()) {
    if (key.startsWith(prefix)) resolveCache.delete(key)
  }
}
