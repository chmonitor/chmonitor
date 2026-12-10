import type { ClickHouseClient } from '@clickhouse/client'
import type { ClickHouseClient as WebClickHouseClient } from '@clickhouse/client-web'

import type { ClickHouseConfig } from './types'

import { debug } from '@chm/logger'

type PoolKey = string
export type PooledClient = {
  client: ClickHouseClient | WebClickHouseClient
  createdAt: number
  lastUsed: number
  inUse: number
}

export const clientPool = new Map<PoolKey, PooledClient>()
const MAX_POOL_SIZE = Number(process.env.CLICKHOUSE_POOL_SIZE) || 10
const CLIENT_TIMEOUT =
  Number(process.env.CLICKHOUSE_POOL_TIMEOUT) || 5 * 60 * 1000
const CLEANUP_INTERVAL =
  Number(process.env.CLICKHOUSE_POOL_CLEANUP_INTERVAL) || 60 * 1000

let cleanupTimer: ReturnType<typeof setInterval> | null = null

function startPeriodicCleanup(): void {
  if (cleanupTimer) return
  cleanupTimer = setInterval(cleanupStaleClients, CLEANUP_INTERVAL)
  if (
    cleanupTimer &&
    typeof cleanupTimer === 'object' &&
    'unref' in cleanupTimer
  ) {
    cleanupTimer.unref()
  }
}

/**
 * Short, non-reversible digest (FNV-1a 32-bit) used to fingerprint a secret
 * inside a pool key. Deliberately dependency-free and synchronous — the
 * WebCrypto digest API is async and `node:crypto` is unavailable on Workers.
 * It is a change detector, not a security primitive.
 */
function secretFingerprint(secret: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < secret.length; i++) {
    hash ^= secret.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

export function getPoolKey(config: ClickHouseConfig, web: boolean): PoolKey {
  // The password is part of the client's identity: without it, two configs
  // sharing host+user+web+db collide, so a rotated CLICKHOUSE_PASSWORD kept
  // reusing the client built with the OLD credentials (issue #2945). Only the
  // digest goes into the key — the key itself is debug-logged below.
  const pw = secretFingerprint(config.password ?? '')
  const base = `${config.host}:${config.user}:${web}:pw=${pw}`
  return config.database ? `${base}:db=${config.database}` : base
}

/**
 * Remove one entry from the pool and dispose its client.
 *
 * Only ever called for an entry with `inUse === 0`: `getClient()` increments
 * `inUse` before handing the client out and `releaseClient()` decrements it in
 * a `finally` after the request, so a zero count means no caller holds it.
 */
function evictEntry(key: PoolKey, reason: string): void {
  const pooled = clientPool.get(key)
  if (!pooled) return

  clientPool.delete(key)
  try {
    const closable = pooled.client as { close?: () => unknown }
    void Promise.resolve(closable.close?.()).catch(() => {})
  } catch (err) {
    debug(`[Connection Pool] Failed to close evicted client: ${key}`, err)
  }
  debug(`[Connection Pool] ${reason}: ${key}`)
}

/**
 * Evict the least-recently-used idle entry, if any. Returns the evicted key,
 * or `null` when every entry is in use (the caller then allows an overflow).
 */
function evictLeastRecentlyUsedIdle(): PoolKey | null {
  let lruKey: PoolKey | null = null
  let lruLastUsed = Number.POSITIVE_INFINITY

  for (const [key, pooled] of clientPool.entries()) {
    if (pooled.inUse > 0) continue
    if (pooled.lastUsed < lruLastUsed) {
      lruKey = key
      lruLastUsed = pooled.lastUsed
    }
  }

  if (lruKey !== null) {
    evictEntry(lruKey, 'Evicted least-recently-used idle client')
  }
  return lruKey
}

export function cleanupStaleClients(): void {
  const now = Date.now()
  const staleKeys: PoolKey[] = []

  for (const [key, pooled] of clientPool.entries()) {
    if (now - pooled.lastUsed > CLIENT_TIMEOUT && pooled.inUse === 0) {
      staleKeys.push(key)
    }
  }

  for (const key of staleKeys) {
    evictEntry(key, 'Cleaned up stale client')
  }
}

export function getPooledClient(
  client: ClickHouseClient | WebClickHouseClient,
  config: ClickHouseConfig,
  web: boolean
): PooledClient {
  const key = getPoolKey(config, web)
  let pooled = clientPool.get(key)

  if (!pooled) {
    // Enforce the advertised cap before inserting. Only idle entries are
    // evicted, so a live query's client is never closed; if every entry is in
    // use the pool temporarily overflows (and the stats report the real size).
    while (clientPool.size >= MAX_POOL_SIZE) {
      if (evictLeastRecentlyUsedIdle() === null) break
    }
    pooled = {
      client,
      createdAt: Date.now(),
      lastUsed: Date.now(),
      inUse: 0,
    }
    clientPool.set(key, pooled)
    debug(`[Connection Pool] Created new client: ${key}`)
  } else {
    pooled.lastUsed = Date.now()
  }

  startPeriodicCleanup()

  return pooled
}

export function getConnectionPoolStats() {
  const clients = Array.from(clientPool.entries()).map(([key, pooled]) => ({
    key,
    inUse: pooled.inUse,
    idleMs: Date.now() - pooled.lastUsed,
    ageMs: Date.now() - pooled.createdAt,
  }))

  return {
    poolSize: clientPool.size,
    maxPoolSize: MAX_POOL_SIZE,
    totalInUse: clients.reduce((sum, c) => sum + c.inUse, 0),
    totalIdle: clients.filter((c) => c.inUse === 0).length,
    clients,
    config: {
      maxPoolSize: MAX_POOL_SIZE,
      clientTimeoutMs: CLIENT_TIMEOUT,
      cleanupIntervalMs: CLEANUP_INTERVAL,
    },
  }
}
