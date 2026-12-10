import { afterAll, beforeEach, describe, expect, it, mock } from 'bun:test'

mock.module('@chm/logger', () => ({
  debug: mock(() => {}),
  error: mock(() => {}),
  warn: mock(() => {}),
  isDebugEnabled: mock(() => false),
}))

const {
  clientPool,
  getPoolKey,
  getPooledClient,
  cleanupStaleClients,
  getConnectionPoolStats,
} = await import(
  new URL('../connection-pool.ts?test=pool', import.meta.url).href
)

describe('getPoolKey', () => {
  it('generates key from host, user, and web flag', () => {
    const config = {
      id: 0,
      host: 'http://localhost:8123',
      user: 'admin',
      password: 'secret',
    }
    expect(getPoolKey(config, false)).toStartWith(
      'http://localhost:8123:admin:false:'
    )
    expect(getPoolKey(config, true)).toStartWith(
      'http://localhost:8123:admin:true:'
    )
  })

  it('differentiates web vs non-web clients', () => {
    const config = { id: 0, host: 'host', user: 'user', password: '' }
    expect(getPoolKey(config, false)).not.toBe(getPoolKey(config, true))
  })

  it('differentiates different hosts', () => {
    const c1 = { id: 0, host: 'host1', user: 'user', password: '' }
    const c2 = { id: 1, host: 'host2', user: 'user', password: '' }
    expect(getPoolKey(c1, false)).not.toBe(getPoolKey(c2, false))
  })

  it('differentiates different users on same host', () => {
    const c1 = { id: 0, host: 'host', user: 'user1', password: '' }
    const c2 = { id: 0, host: 'host', user: 'user2', password: '' }
    expect(getPoolKey(c1, false)).not.toBe(getPoolKey(c2, false))
  })

  // Regression coverage for issue #2945: the password is part of the client's
  // identity. Without it, a rotated CLICKHOUSE_PASSWORD resolves to the pooled
  // client built with the OLD credentials.
  describe('password is part of the key (issue #2945)', () => {
    it('differentiates a rotated password on the same host+user', () => {
      const before = { id: 0, host: 'host', user: 'admin', password: 'old_pw' }
      const after = { id: 0, host: 'host', user: 'admin', password: 'new_pw' }
      expect(getPoolKey(before, false)).not.toBe(getPoolKey(after, false))
    })

    it('distinguishes an empty password from a set one', () => {
      const none = { id: 0, host: 'host', user: 'admin', password: '' }
      const some = { id: 0, host: 'host', user: 'admin', password: 'pw' }
      expect(getPoolKey(none, false)).not.toBe(getPoolKey(some, false))
    })

    it('is stable for the same credentials (pooling still works)', () => {
      const a = { id: 0, host: 'host', user: 'admin', password: 'same_pw' }
      const b = { id: 9, host: 'host', user: 'admin', password: 'same_pw' }
      expect(getPoolKey(a, false)).toBe(getPoolKey(b, false))
    })

    it('never embeds the raw secret — the key is debug-logged', () => {
      const config = {
        id: 0,
        host: 'host',
        user: 'admin',
        password: 'super-secret-value',
      }
      expect(getPoolKey(config, false)).not.toContain('super-secret-value')
    })
  })
})

describe('getPooledClient', () => {
  beforeEach(() => {
    clientPool.clear()
  })

  afterAll(() => {
    clientPool.clear()
    mock.restore()
  })

  it('creates a new pooled client when none exists', () => {
    const config = { id: 0, host: 'host1', user: 'admin', password: 'pw' }
    const fakeClient = { query: mock(() => {}) }

    const pooled = getPooledClient(fakeClient, config, false)

    expect(pooled.client).toBe(fakeClient)
    expect(pooled.createdAt).toBeGreaterThan(0)
    expect(pooled.lastUsed).toBeGreaterThan(0)
    expect(pooled.inUse).toBe(0)
    expect(clientPool.has(getPoolKey(config, false))).toBe(true)
  })

  it('reuses existing pooled client on subsequent calls', () => {
    const config = { id: 0, host: 'host1', user: 'admin', password: 'pw' }
    const fakeClient1 = { query: mock(() => {}) }
    const fakeClient2 = { query: mock(() => {}) }

    const first = getPooledClient(fakeClient1, config, false)
    const second = getPooledClient(fakeClient2, config, false)

    expect(second.client).toBe(fakeClient1)
    expect(first).toBe(second)
    expect(second.lastUsed).toBeGreaterThanOrEqual(first.createdAt)
  })

  it('creates separate entries for different configs', () => {
    const config1 = { id: 0, host: 'host1', user: 'admin', password: 'pw' }
    const config2 = { id: 1, host: 'host2', user: 'admin', password: 'pw' }

    const fakeClient = { query: mock(() => {}) }
    getPooledClient(fakeClient, config1, false)
    getPooledClient(fakeClient, config2, false)

    expect(clientPool.size).toBe(2)
  })
})

describe('cleanupStaleClients', () => {
  beforeEach(() => {
    clientPool.clear()
  })

  it('removes stale clients that are not in use', () => {
    const config = { id: 0, host: 'stale-host', user: 'admin', password: '' }
    const fakeClient = { query: mock(() => {}) }

    const pooled = getPooledClient(fakeClient, config, false)
    pooled.lastUsed = Date.now() - 600_000 // 10 minutes ago
    pooled.inUse = 0

    cleanupStaleClients()
    expect(clientPool.size).toBe(0)
  })

  it('keeps stale clients that are still in use', () => {
    const config = { id: 0, host: 'active-host', user: 'admin', password: '' }
    const fakeClient = { query: mock(() => {}) }

    const pooled = getPooledClient(fakeClient, config, false)
    pooled.lastUsed = Date.now() - 600_000 // stale
    pooled.inUse = 1 // but in use

    cleanupStaleClients()
    expect(clientPool.size).toBe(1)
  })

  it('keeps recent clients', () => {
    const config = { id: 0, host: 'recent-host', user: 'admin', password: '' }
    const fakeClient = { query: mock(() => {}) }

    getPooledClient(fakeClient, config, false)

    cleanupStaleClients()
    expect(clientPool.size).toBe(1)
  })

  it('handles empty pool gracefully', () => {
    clientPool.clear()
    expect(() => cleanupStaleClients()).not.toThrow()
    expect(clientPool.size).toBe(0)
  })
})

describe('pool size cap', () => {
  beforeEach(() => {
    clientPool.clear()
  })

  afterAll(() => {
    clientPool.clear()
  })

  function makeConfig(index: number) {
    return {
      id: index,
      host: `http://cap-host-${index}:8123`,
      user: 'admin',
      password: 'pw',
    }
  }

  it('never exceeds the cap while idle entries exist', () => {
    const cap = getConnectionPoolStats().maxPoolSize
    const fakeClient = { query: mock(() => {}) }

    for (let i = 0; i < cap + 5; i++) {
      getPooledClient(fakeClient, makeConfig(i), false)
    }

    expect(clientPool.size).toBeLessThanOrEqual(cap)
  })

  it('evicts the least-recently-used idle entry first', () => {
    const cap = getConnectionPoolStats().maxPoolSize
    const fakeClient = { query: mock(() => {}) }
    for (let i = 0; i < cap; i++) {
      getPooledClient(fakeClient, makeConfig(i), false)
    }

    const now = Date.now()
    clientPool.get(getPoolKey(makeConfig(0), false))!.lastUsed = now - 10_000
    clientPool.get(getPoolKey(makeConfig(1), false))!.lastUsed = now - 5_000

    getPooledClient(fakeClient, makeConfig(cap), false)

    expect(clientPool.has(getPoolKey(makeConfig(0), false))).toBe(false)
    expect(clientPool.has(getPoolKey(makeConfig(1), false))).toBe(true)
    expect(clientPool.size).toBe(cap)
  })

  it('refreshes lastUsed on reuse, so a recently used entry is not evicted first', () => {
    const cap = getConnectionPoolStats().maxPoolSize
    const fakeClient = { query: mock(() => {}) }
    for (let i = 0; i < cap; i++) {
      getPooledClient(fakeClient, makeConfig(i), false)
    }

    const now = Date.now()
    clientPool.get(getPoolKey(makeConfig(0), false))!.lastUsed = now - 10_000
    clientPool.get(getPoolKey(makeConfig(1), false))!.lastUsed = now - 5_000

    getPooledClient(fakeClient, makeConfig(0), false) // reuse refreshes entry 0
    getPooledClient(fakeClient, makeConfig(cap), false)

    expect(clientPool.has(getPoolKey(makeConfig(0), false))).toBe(true)
    expect(clientPool.has(getPoolKey(makeConfig(1), false))).toBe(false)
  })

  it('never evicts an in-use client, even when it is the least recently used', () => {
    const cap = getConnectionPoolStats().maxPoolSize
    const fakeClient = { query: mock(() => {}) }
    const heldConfig = makeConfig(0)
    const held = getPooledClient(fakeClient, heldConfig, false)
    held.inUse = 1
    held.lastUsed = Date.now() - 60_000 // older than every other entry

    for (let i = 1; i <= cap + 5; i++) {
      getPooledClient(fakeClient, makeConfig(i), false)
    }

    expect(clientPool.get(getPoolKey(heldConfig, false))).toBe(held)
  })

  it('allows a temporary overflow when every entry is in use, with honest stats', () => {
    const cap = getConnectionPoolStats().maxPoolSize
    const fakeClient = { query: mock(() => {}) }
    for (let i = 0; i <= cap; i++) {
      getPooledClient(fakeClient, makeConfig(i), false).inUse = 1
    }

    expect(clientPool.size).toBe(cap + 1)
    const stats = getConnectionPoolStats()
    expect(stats.poolSize).toBe(cap + 1)
    expect(stats.maxPoolSize).toBe(cap)
    expect(stats.totalInUse).toBe(cap + 1)
    expect(stats.totalIdle).toBe(0)
  })

  it('closes each evicted client exactly once', () => {
    const cap = getConnectionPoolStats().maxPoolSize
    const closes = Array.from({ length: cap + 2 }, () =>
      mock(() => Promise.resolve())
    )

    for (let i = 0; i < cap; i++) {
      getPooledClient(
        { query: mock(() => {}), close: closes[i] },
        makeConfig(i),
        false
      )
    }
    // Two inserts past the cap evict the two oldest entries (0 then 1).
    getPooledClient(
      { query: mock(() => {}), close: closes[cap] },
      makeConfig(cap),
      false
    )
    getPooledClient(
      { query: mock(() => {}), close: closes[cap + 1] },
      makeConfig(cap + 1),
      false
    )

    expect(closes[0]).toHaveBeenCalledTimes(1)
    expect(closes[1]).toHaveBeenCalledTimes(1)
    expect(closes[2]).not.toHaveBeenCalled()
    expect(clientPool.size).toBe(cap)
  })
})

describe('getConnectionPoolStats', () => {
  beforeEach(() => {
    clientPool.clear()
  })

  it('returns stats for empty pool', () => {
    const stats = getConnectionPoolStats()
    expect(stats.poolSize).toBe(0)
    expect(stats.totalInUse).toBe(0)
    expect(stats.totalIdle).toBe(0)
    expect(stats.clients).toEqual([])
    expect(stats.config.maxPoolSize).toBeGreaterThan(0)
  })

  it('returns stats for populated pool', () => {
    const config = { id: 0, host: 'host1', user: 'admin', password: '' }
    const fakeClient = { query: mock(() => {}) }

    const pooled = getPooledClient(fakeClient, config, false)
    pooled.inUse = 3

    const stats = getConnectionPoolStats()
    expect(stats.poolSize).toBe(1)
    expect(stats.totalInUse).toBe(3)
    expect(stats.totalIdle).toBe(0)
    expect(stats.clients).toHaveLength(1)
    expect(stats.clients[0].key).toBe(getPoolKey(config, false))
    expect(stats.clients[0].inUse).toBe(3)
  })

  it('reports mixed idle and in-use clients', () => {
    const config1 = { id: 0, host: 'host1', user: 'admin', password: '' }
    const config2 = { id: 1, host: 'host2', user: 'admin', password: '' }
    const fakeClient = { query: mock(() => {}) }

    const p1 = getPooledClient(fakeClient, config1, false)
    getPooledClient(fakeClient, config2, false)
    p1.inUse = 1

    const stats = getConnectionPoolStats()
    expect(stats.poolSize).toBe(2)
    expect(stats.totalInUse).toBe(1)
    expect(stats.totalIdle).toBe(1)
  })

  it('includes config values', () => {
    const stats = getConnectionPoolStats()
    expect(stats.config.clientTimeoutMs).toBeGreaterThan(0)
    expect(stats.config.cleanupIntervalMs).toBeGreaterThan(0)
  })
})
