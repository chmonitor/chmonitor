/**
 * Bounded-concurrency peer resolution in {@link resolveMergedDiffHosts}.
 *
 * Both peer loops used to await one credential round-trip per item serially.
 * These tests pin the pooled version: every item is still fetched exactly
 * once, the input order survives, and more than one fetch is in flight while
 * staying within the pool width (3).
 *
 * Mocks are process-global, so this file mocks the seams before importing the
 * module and relies on `bun test --isolate` to keep them local.
 */

import { afterAll, describe, expect, mock, test } from 'bun:test'

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

interface Tracker {
  calls: number
  maxInFlight: number
  inFlight: number
  started: number[]
}

function tracker(): Tracker {
  return { calls: 0, maxInFlight: 0, inFlight: 0, started: [] }
}

async function tracked<T>(t: Tracker, id: number, value: T): Promise<T> {
  t.calls += 1
  t.started.push(id)
  t.inFlight += 1
  t.maxInFlight = Math.max(t.maxInFlight, t.inFlight)
  try {
    await sleep(5)
    return value
  } finally {
    t.inFlight -= 1
  }
}

const dbTracker = tracker()
const browserTracker = tracker()

const connections = Array.from({ length: 10 }, (_, i) => ({
  id: `conn-${i}`,
  userId: 'u1',
  name: `conn-${i}`,
  hostUrl: `http://h-${i}`,
  chUser: 'default',
  hostId: -1000 - i,
  engine: 'clickhouse' as const,
  createdAt: 0,
  updatedAt: 0,
}))

const sessions = Array.from({ length: 6 }, (_, i) => ({
  hostId: -1 - i,
  name: `browser-${i}`,
  sessionToken: `tok-${i}`,
}))

mock.module('@/lib/connection-store/server-feature', () => ({
  getUserConnectionsServerConfig: () => ({
    dbStorageEnabled: true,
    requiresAuth: true,
    encryptionConfigured: true,
  }),
}))
mock.module('@/lib/connection-store/auth', () => ({
  resolveConnectionUserId: async () => 'u1',
}))
mock.module('@/lib/connection-store/resolve-store', () => ({
  resolveConnectionStore: async () => ({
    list: async () => connections,
    getCredentials: async (_userId: string, connectionId: string) =>
      tracked(dbTracker, Number(connectionId.slice('conn-'.length)), {
        host: `http://${connectionId}`,
        user: 'default',
        password: '',
      }),
  }),
}))
mock.module('@/lib/connection-query/resolve-credentials', () => ({
  resolveProxyCredentials: async (input: { sessionToken?: string }) =>
    tracked(
      browserTracker,
      Number(String(input.sessionToken).slice('tok-'.length)),
      { host: `http://${input.sessionToken}`, user: 'default', password: '' }
    ),
}))
mock.module('@/lib/cloud/reject-demo-host', () => ({
  isDemoHostBlockedForRequest: async () => false,
}))
mock.module('@/lib/api/clickhouse-config', () => ({
  getClickHouseConfigsFromEnv: () => [],
}))

const { resolveMergedDiffHosts } = await import('./merged-diff-hosts')

afterAll(() => {
  mock.restore()
})

const POOL_WIDTH = 3

describe('resolveMergedDiffHosts bounded concurrency', () => {
  test('database peers: 10 connections, one credential fetch each, order kept, >1 in flight', async () => {
    const { peers } = await resolveMergedDiffHosts({ bindings: {} })

    expect(dbTracker.calls).toBe(10)
    expect(dbTracker.maxInFlight).toBeGreaterThan(1)
    expect(dbTracker.maxInFlight).toBeLessThanOrEqual(POOL_WIDTH)
    expect(dbTracker.started).toEqual(Array.from({ length: 10 }, (_, i) => i))
    expect(peers.map((p) => p.id)).toEqual(connections.map((c) => c.hostId))
  })

  test('browser peers: one resolve per session, order kept, >1 in flight', async () => {
    const { peers } = await resolveMergedDiffHosts({
      bindings: {},
      browserSessions: sessions,
    })

    expect(browserTracker.calls).toBe(6)
    expect(browserTracker.maxInFlight).toBeGreaterThan(1)
    expect(browserTracker.maxInFlight).toBeLessThanOrEqual(POOL_WIDTH)
    expect(browserTracker.started).toEqual(
      Array.from({ length: 6 }, (_, i) => i)
    )
    expect(peers.filter((p) => p.kind === 'browser').map((p) => p.id)).toEqual(
      sessions.map((s) => s.hostId)
    )
  })
})
