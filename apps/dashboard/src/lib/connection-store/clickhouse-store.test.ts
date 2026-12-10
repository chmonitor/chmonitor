/**
 * SQL-generation tests for the ClickHouse connection store, run against a
 * mocked state-ClickHouse executor (no live ClickHouse required). Verifies
 * the DDL shape, user scoping via bound params, FINAL reads, and the
 * delete-not-found contract.
 */

import type { StateClickHouseExecutor } from '@/lib/state-backend/clickhouse-client'
import type { StateClickHouseConfig } from '@/lib/state-backend/config'

import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'

mock.module('@chm/platform', () => ({
  getPlatformBindings: () => ({ getD1Database: () => undefined }),
}))

const { buildConnectionsDdl, ClickHouseConnectionStore } = await import(
  './clickhouse-store'
)
const { ConnectionStoreError } = await import('./types')
const { clearResolveCache } = await import(
  '@/lib/connection-sessions/resolve-cache'
)

const CONFIG: StateClickHouseConfig = {
  url: 'http://ch:8123',
  user: 'default',
  password: '',
  database: 'chmonitor',
  tablePrefix: 'chm_state_',
}

interface Call {
  kind: 'command' | 'query'
  sql: string
  params?: Record<string, string | number>
}

function mockExecutor(queryResult: unknown[] = []) {
  const calls: Call[] = []
  const executor: StateClickHouseExecutor = {
    async command(sql, params) {
      calls.push({ kind: 'command', sql, params })
    },
    async query<T>(sql: string, params?: Record<string, string | number>) {
      calls.push({ kind: 'query', sql, params })
      return queryResult as T[]
    },
  }
  return { executor, calls }
}

const ROW = {
  id: 'conn-1',
  user_id: 'user-a',
  name: 'Prod',
  host_url: 'https://ch.example:8443',
  ch_user: 'monitor',
  host_id: -1000,
  engine: 'clickhouse',
  encrypted_payload: 'payload',
  created_at: 1,
  updated_at: 1,
}

describe('buildConnectionsDdl', () => {
  test('creates a ReplacingMergeTree versioned by updated_at, keyed (user_id, id)', () => {
    const ddl = buildConnectionsDdl('chmonitor', 'chm_state_')
    expect(ddl).toContain(
      'CREATE TABLE IF NOT EXISTS chmonitor.chm_state_user_connections'
    )
    expect(ddl).toContain('ENGINE = ReplacingMergeTree(updated_at)')
    expect(ddl).toContain('ORDER BY (user_id, id)')
  })
})

describe('ClickHouseConnectionStore SQL', () => {
  test('lazily creates database + table before the first read', async () => {
    const { executor, calls } = mockExecutor()
    const store = new ClickHouseConnectionStore(CONFIG, executor)
    await store.list('user-a')
    expect(calls[0]?.sql).toBe('CREATE DATABASE IF NOT EXISTS chmonitor')
    expect(calls[1]?.sql).toContain('CREATE TABLE IF NOT EXISTS')
  })

  test('list is user-scoped, reads FINAL, and binds params', async () => {
    const { executor, calls } = mockExecutor([ROW])
    const store = new ClickHouseConnectionStore(CONFIG, executor)
    const metas = await store.list('user-a')
    const listCall = calls.find((c) => c.kind === 'query')
    expect(listCall?.sql).toContain(
      'FROM chmonitor.chm_state_user_connections FINAL'
    )
    expect(listCall?.sql).toContain('user_id = {user_id:String}')
    expect(listCall?.params).toEqual({ user_id: 'user-a' })
    // Row mapping (and no encrypted payload in list metadata).
    expect(metas[0]).toMatchObject({
      id: 'conn-1',
      userId: 'user-a',
      hostId: -1000,
      engine: 'clickhouse',
    })
    expect(metas[0]).not.toHaveProperty('encryptedPayload')
  })

  test('get scopes by user AND id with bound params', async () => {
    const { executor, calls } = mockExecutor([ROW])
    const store = new ClickHouseConnectionStore(CONFIG, executor)
    const stored = await store.get('user-a', 'conn-1')
    const getCall = calls.find((c) => c.kind === 'query')
    expect(getCall?.sql).toContain(
      'user_id = {user_id:String} AND id = {id:String}'
    )
    expect(getCall?.params).toEqual({ user_id: 'user-a', id: 'conn-1' })
    expect(stored?.encryptedPayload).toBe('payload')
  })

  test('delete issues a user-scoped lightweight DELETE after existence check', async () => {
    const { executor, calls } = mockExecutor([ROW])
    const store = new ClickHouseConnectionStore(CONFIG, executor)
    await store.delete('user-a', 'conn-1')
    const del = calls.find((c) => c.sql.startsWith('DELETE FROM'))
    expect(del?.sql).toContain(
      'WHERE user_id = {user_id:String} AND id = {id:String}'
    )
    expect(del?.params).toEqual({ user_id: 'user-a', id: 'conn-1' })
  })

  test('delete throws NOT_FOUND when the connection does not exist', async () => {
    const { executor } = mockExecutor([])
    const store = new ClickHouseConnectionStore(CONFIG, executor)
    await expect(store.delete('user-a', 'missing')).rejects.toThrow(
      ConnectionStoreError
    )
  })
})

/**
 * In-memory executor for the getCredentials cache: rows keyed by the bound
 * params, writes applied like the real store (ReplacingMergeTree insert,
 * lightweight delete), and a read counter.
 */
function cacheExecutor() {
  const rows: Array<Record<string, string | number>> = []
  let reads = 0
  let failNextQuery: Error | null = null

  const executor: StateClickHouseExecutor = {
    async command(sql, params) {
      if (sql.startsWith('INSERT INTO')) {
        const row = { ...ROW, ...params }
        const index = rows.findIndex(
          (r) => r.id === row.id && r.user_id === row.user_id
        )
        if (index === -1) rows.push(row)
        else rows[index] = row
      }
      if (sql.startsWith('DELETE FROM')) {
        const index = rows.findIndex(
          (r) => r.user_id === params?.user_id && r.id === params?.id
        )
        if (index !== -1) rows.splice(index, 1)
      }
    },
    async query<T>(_sql: string, params?: Record<string, string | number>) {
      reads++
      if (failNextQuery) {
        const error = failNextQuery
        failNextQuery = null
        throw error
      }
      return rows.filter(
        (r) =>
          r.user_id === params?.user_id &&
          (params?.id === undefined || r.id === params.id)
      ) as T[]
    },
  }

  return {
    executor,
    reads: () => reads,
    failNextQuery(error: Error) {
      failNextQuery = error
    },
  }
}

describe('ClickHouseConnectionStore getCredentials cache', () => {
  const originalKey = process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY

  beforeEach(() => {
    process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY =
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
    clearResolveCache()
  })

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY
    } else {
      process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY = originalKey
    }
  })

  test('repeated gets within the TTL read once', async () => {
    const { executor, reads } = cacheExecutor()
    const store = new ClickHouseConnectionStore(CONFIG, executor)
    // Seed through the public create() path so the executor owns the row.
    await store.create('user-a', {
      name: 'Prod',
      hostUrl: 'https://ch.example',
      chUser: 'monitor',
      credentials: {
        host: 'https://ch.example',
        user: 'monitor',
        password: 'pw',
      },
    })
    const [meta] = await store.list('user-a')
    const before = reads()

    const first = await store.getCredentials('user-a', meta.id)
    const second = await store.getCredentials('user-a', meta.id)

    expect(first?.password).toBe('pw')
    expect(second).toEqual(first)
    expect(reads() - before).toBe(1)
  })

  test('a rejected read is not cached', async () => {
    const { executor, reads, failNextQuery } = cacheExecutor()
    const store = new ClickHouseConnectionStore(CONFIG, executor)
    await store.create('user-a', {
      name: 'Prod',
      hostUrl: 'https://ch.example',
      chUser: 'monitor',
      credentials: {
        host: 'https://ch.example',
        user: 'monitor',
        password: 'pw',
      },
    })
    const [meta] = await store.list('user-a')
    const before = reads()

    failNextQuery(new Error('ch down'))
    await expect(store.getCredentials('user-a', meta.id)).rejects.toThrow(
      'ch down'
    )

    expect((await store.getCredentials('user-a', meta.id))?.password).toBe('pw')
    expect(reads() - before).toBe(2)
  })

  test('a miss is not cached', async () => {
    const { executor, reads } = cacheExecutor()
    const store = new ClickHouseConnectionStore(CONFIG, executor)

    expect(await store.getCredentials('user-a', 'missing')).toBeNull()
    expect(await store.getCredentials('user-a', 'missing')).toBeNull()

    expect(reads()).toBe(2)
  })

  test('different users do not share entries', async () => {
    const { executor, reads } = cacheExecutor()
    const store = new ClickHouseConnectionStore(CONFIG, executor)
    await store.create('user-a', {
      name: 'A',
      hostUrl: 'https://a.example',
      chUser: 'monitor',
      credentials: {
        host: 'https://a.example',
        user: 'monitor',
        password: 'a',
      },
    })
    await store.create('user-b', {
      name: 'B',
      hostUrl: 'https://b.example',
      chUser: 'monitor',
      credentials: {
        host: 'https://b.example',
        user: 'monitor',
        password: 'b',
      },
    })
    const [metaA] = await store.list('user-a')
    const [metaB] = await store.list('user-b')
    const before = reads()

    expect((await store.getCredentials('user-a', metaA.id))?.password).toBe('a')
    expect((await store.getCredentials('user-b', metaB.id))?.password).toBe('b')

    expect(reads() - before).toBe(2)
  })

  test('update invalidates the cached credentials', async () => {
    const { executor } = cacheExecutor()
    const store = new ClickHouseConnectionStore(CONFIG, executor)
    await store.create('user-a', {
      name: 'Prod',
      hostUrl: 'https://ch.example',
      chUser: 'monitor',
      credentials: {
        host: 'https://ch.example',
        user: 'monitor',
        password: 'old',
      },
    })
    const [meta] = await store.list('user-a')

    expect((await store.getCredentials('user-a', meta.id))?.password).toBe(
      'old'
    )

    await store.update('user-a', meta.id, {
      credentials: {
        host: 'https://ch.example',
        user: 'monitor',
        password: 'new',
      },
    })

    expect((await store.getCredentials('user-a', meta.id))?.password).toBe(
      'new'
    )
  })

  test('delete invalidates the cached credentials', async () => {
    const { executor } = cacheExecutor()
    const store = new ClickHouseConnectionStore(CONFIG, executor)
    await store.create('user-a', {
      name: 'Prod',
      hostUrl: 'https://ch.example',
      chUser: 'monitor',
      credentials: {
        host: 'https://ch.example',
        user: 'monitor',
        password: 'pw',
      },
    })
    const [meta] = await store.list('user-a')

    expect(await store.getCredentials('user-a', meta.id)).not.toBeNull()

    await store.delete('user-a', meta.id)

    expect(await store.getCredentials('user-a', meta.id)).toBeNull()
  })

  test('callers get independent copies of the cached object', async () => {
    const { executor, reads } = cacheExecutor()
    const store = new ClickHouseConnectionStore(CONFIG, executor)
    await store.create('user-a', {
      name: 'Prod',
      hostUrl: 'https://ch.example',
      chUser: 'monitor',
      credentials: {
        host: 'https://ch.example',
        user: 'monitor',
        password: 'pw',
      },
    })
    const [meta] = await store.list('user-a')
    const before = reads()

    const first = await store.getCredentials('user-a', meta.id)
    if (!first) throw new Error('expected credentials')
    first.password = 'mutated'
    const second = await store.getCredentials('user-a', meta.id)

    expect(second?.password).toBe('pw')
    expect(second).not.toBe(first)
    expect(reads() - before).toBe(1)
  })
})
