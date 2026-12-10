/**
 * PostgresConnectionStore.getCredentials caches the read + decrypt for 30s,
 * never caches a rejection or a miss, keys by (user, connection), and re-reads
 * after an update/delete. Each caller gets its own copy of the cached object.
 *
 * `postgres` is mocked with a tagged-template fake that serves rows from a
 * map, applies UPDATE/DELETE like the real table, and counts SELECT reads.
 */

import type { ConnectionCredentials } from '../types'

import { afterAll, beforeEach, expect, mock, test } from 'bun:test'

interface PgRow {
  id: string
  user_id: string
  name: string
  host_url: string
  ch_user: string
  host_id: number
  engine: string
  encrypted_payload: string
  created_at: string
  updated_at: string
}

const rows = new Map<string, PgRow>()
let reads = 0
let failNextSelect: Error | null = null

function isTemplate(args: unknown[]): boolean {
  return Array.isArray(args[0]) && 'raw' in (args[0] as object)
}

function makeSql() {
  function sql(...args: unknown[]): unknown {
    if (!isTemplate(args)) return { __fragment: true }
    const text = (args[0] as string[]).join('?')
    const values = args.slice(1)

    if (text.includes('UPDATE user_connections')) {
      const row = rows.get(`${values[5]}:${values[6]}`)
      if (row) {
        row.name = values[0] as string
        row.host_url = values[1] as string
        row.ch_user = values[2] as string
        row.encrypted_payload = values[3] as string
        row.updated_at = String(values[4])
      }
      return Promise.resolve([])
    }
    if (text.includes('DELETE FROM user_connections')) {
      const existed = rows.delete(`${values[0]}:${values[1]}`)
      return Promise.resolve(existed ? [{ id: values[1] }] : [])
    }
    if (text.includes('SELECT')) {
      reads++
      if (failNextSelect) {
        const error = failNextSelect
        failNextSelect = null
        return Promise.reject(error)
      }
      const row = rows.get(`${values[0]}:${values[1]}`)
      return Promise.resolve(row ? [row] : [])
    }
    return Promise.resolve([])
  }
  sql.unsafe = async () => []
  return sql
}

let currentSql = makeSql()

const realPostgres = { ...(await import('postgres')) }

mock.module('postgres', () => ({
  default: (_url?: string, _opts?: unknown) => currentSql,
}))

// Restore the real module so this mock never leaks into other test files.
afterAll(() => {
  mock.module('postgres', () => ({ ...realPostgres }))
})

const { PostgresConnectionStore } = await import('../postgres-store')
const { encryptCredentials } = await import('../crypto')
const { clearResolveCache } = await import(
  '@/lib/connection-sessions/resolve-cache'
)

async function seed(id: string, userId: string, creds: ConnectionCredentials) {
  rows.set(`${userId}:${id}`, {
    id,
    user_id: userId,
    name: id,
    host_url: creds.host,
    ch_user: creds.user,
    host_id: -1,
    engine: creds.kind ?? 'clickhouse',
    encrypted_payload: await encryptCredentials(creds),
    created_at: '1',
    updated_at: '1',
  })
}

beforeEach(() => {
  rows.clear()
  reads = 0
  failNextSelect = null
  currentSql = makeSql()
  clearResolveCache()
  process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY =
    'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
})

test('repeated gets within the TTL read the row once', async () => {
  await seed('c1', 'u1', {
    host: 'https://ch.example',
    user: 'u',
    password: 'pw',
  })
  const store = new PostgresConnectionStore('postgres://test')

  const first = await store.getCredentials('u1', 'c1')
  const second = await store.getCredentials('u1', 'c1')

  expect(reads).toBe(1)
  expect(second).toEqual(first)
  expect(second?.password).toBe('pw')
})

test('a rejected read is not cached', async () => {
  await seed('c1', 'u1', {
    host: 'https://ch.example',
    user: 'u',
    password: 'pw',
  })
  const store = new PostgresConnectionStore('postgres://test')

  failNextSelect = new Error('pg down')
  await expect(store.getCredentials('u1', 'c1')).rejects.toThrow('pg down')

  expect((await store.getCredentials('u1', 'c1'))?.password).toBe('pw')
  expect(reads).toBe(2)
})

test('a miss is not cached', async () => {
  const store = new PostgresConnectionStore('postgres://test')

  expect(await store.getCredentials('u1', 'missing')).toBeNull()
  expect(await store.getCredentials('u1', 'missing')).toBeNull()

  expect(reads).toBe(2)
})

test('different users and connections do not share entries', async () => {
  await seed('c1', 'u1', {
    host: 'https://a.example',
    user: 'u',
    password: 'a',
  })
  await seed('c1', 'u2', {
    host: 'https://b.example',
    user: 'u',
    password: 'b',
  })
  const store = new PostgresConnectionStore('postgres://test')

  expect((await store.getCredentials('u1', 'c1'))?.password).toBe('a')
  expect((await store.getCredentials('u2', 'c1'))?.password).toBe('b')

  expect(reads).toBe(2)
})

test('update invalidates the cached credentials', async () => {
  await seed('c1', 'u1', {
    host: 'https://ch.example',
    user: 'u',
    password: 'old',
  })
  const store = new PostgresConnectionStore('postgres://test')

  expect((await store.getCredentials('u1', 'c1'))?.password).toBe('old')

  await store.update('u1', 'c1', {
    credentials: { host: 'https://ch.example', user: 'u', password: 'new' },
  })

  expect((await store.getCredentials('u1', 'c1'))?.password).toBe('new')
})

test('delete invalidates the cached credentials', async () => {
  await seed('c1', 'u1', {
    host: 'https://ch.example',
    user: 'u',
    password: 'pw',
  })
  const store = new PostgresConnectionStore('postgres://test')

  expect(await store.getCredentials('u1', 'c1')).not.toBeNull()

  await store.delete('u1', 'c1')

  expect(await store.getCredentials('u1', 'c1')).toBeNull()
})

test('callers get independent copies of the cached object', async () => {
  await seed('c1', 'u1', {
    host: 'https://ch.example',
    user: 'u',
    password: 'pw',
  })
  const store = new PostgresConnectionStore('postgres://test')

  const first = await store.getCredentials('u1', 'c1')
  if (!first) throw new Error('expected credentials')
  first.password = 'mutated'

  const second = await store.getCredentials('u1', 'c1')

  expect(second?.password).toBe('pw')
  expect(second).not.toBe(first)
  expect(reads).toBe(1)
})
