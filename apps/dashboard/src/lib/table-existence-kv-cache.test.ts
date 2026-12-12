import {
  getTableExistenceCache,
  resetTableExistenceCacheInstance,
} from './table-existence-kv-cache'
import { beforeEach, describe, expect, it } from 'bun:test'

function createFakeKv() {
  const store = new Map<string, { value: string; expirationTtl?: number }>()
  const puts: string[] = []
  const kv = {
    get: async (key: string, _options?: { type?: string }) => {
      const entry = store.get(key)
      return entry ? JSON.parse(entry.value) : null
    },
    put: async (
      key: string,
      value: string,
      options?: { expirationTtl?: number }
    ) => {
      puts.push(key)
      store.set(key, { value, expirationTtl: options?.expirationTtl })
    },
    delete: async (key: string) => {
      store.delete(key)
    },
    list: async ({ prefix }: { prefix: string }) => ({
      keys: [...store.keys()]
        .filter((name) => name.startsWith(prefix))
        .map((name) => ({ name })),
      list_complete: true,
    }),
  } as unknown as KVNamespace
  return { kv, store, puts }
}

describe('getTableExistenceCache — Node/self-hosted degradation (issue #2183)', () => {
  beforeEach(() => {
    resetTableExistenceCacheInstance()
  })

  it('degrades to a no-op when no KV binding is passed (Node/self-hosted path)', async () => {
    const cache = getTableExistenceCache(null)
    expect(await cache.get('0:system.backup_log')).toBeNull()
    await cache.set('0:system.backup_log', true, 300) // should not throw
    expect(await cache.get('0:system.backup_log')).toBeNull()
  })

  it('gets and sets through the injected KV binding', async () => {
    const { kv } = createFakeKv()
    const cache = getTableExistenceCache(kv)

    expect(await cache.get('0:system.backup_log')).toBeNull()
    await cache.set('0:system.backup_log', true, 300)
    expect(await cache.get('0:system.backup_log')).toBe(true)
  })

  it('writes with the given TTL under a namespaced key', async () => {
    const { kv, store } = createFakeKv()
    const cache = getTableExistenceCache(kv)
    await cache.set('0:system.backup_log', false, 300)
    expect(store.get('ch-table-exists:0:system.backup_log')).toEqual({
      value: 'false',
      expirationTtl: 300,
    })
  })

  it('skips the write when KV already holds the same value', async () => {
    const { kv, puts } = createFakeKv()
    const cache = getTableExistenceCache(kv)

    await cache.set('0:system.backup_log', false, 86400)
    await cache.set('0:system.backup_log', false, 86400)

    expect(puts).toEqual(['ch-table-exists:0:system.backup_log'])
  })

  it('writes when the stored value flips', async () => {
    const { kv, puts } = createFakeKv()
    const cache = getTableExistenceCache(kv)

    await cache.set('0:system.t', false, 86400)
    await cache.set('0:system.t', true, 86400)

    expect(puts).toEqual([
      'ch-table-exists:0:system.t',
      'ch-table-exists:0:system.t',
    ])
    expect(await cache.get('0:system.t')).toBe(true)
  })

  it('delete removes one entry; deletePrefix removes only matching keys', async () => {
    const { kv, store } = createFakeKv()
    const cache = getTableExistenceCache(kv)
    await cache.set('0:system.t', true, 300)
    await cache.set('0:system.t.col', true, 300)
    await cache.set('0:system.t2', true, 300)

    await cache.deletePrefix('0:system.t.')
    expect([...store.keys()].sort()).toEqual([
      'ch-table-exists:0:system.t',
      'ch-table-exists:0:system.t2',
    ])
    await cache.delete('0:system.t')
    expect([...store.keys()]).toEqual(['ch-table-exists:0:system.t2'])
  })

  it('memoizes the instance across calls', () => {
    const first = getTableExistenceCache(null)
    const second = getTableExistenceCache(createFakeKv().kv)
    expect(second).toBe(first)
  })
})
