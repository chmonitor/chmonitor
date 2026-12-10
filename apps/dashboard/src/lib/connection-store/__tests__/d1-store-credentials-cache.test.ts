/**
 * D1ConnectionStore.getCredentials caches the read + decrypt for 30s, never
 * caches a rejection or a miss, keys by (user, connection), and re-reads after
 * an update/delete. Each caller gets its own copy of the cached object.
 */

import { afterAll, beforeEach, expect, mock, test } from 'bun:test'

interface FakeRow {
  id: string
  user_id: string
  name: string
  host_url: string
  ch_user: string
  host_id: number
  engine: string
  encrypted_payload: string
  created_at: number
  updated_at: number
}

const rows: FakeRow[] = []
let reads = 0
let failNextRead: Error | null = null

const fakeDb = {
  prepare(sql: string) {
    return {
      bind(...binds: unknown[]) {
        return {
          async first() {
            reads++
            if (failNextRead) {
              const error = failNextRead
              failNextRead = null
              throw error
            }
            if (!sql.includes('FROM user_connections')) throw new Error(sql)
            return rows.find((r) => r.user_id === binds[0] && r.id === binds[1])
          },
          async run() {
            // UPDATE ... SET name=?1, host_url=?2, ch_user=?3, encrypted_payload=?4, updated_at=?5 WHERE user_id=?6 AND id=?7
            if (sql.includes('UPDATE user_connections')) {
              const row = rows.find(
                (r) => r.user_id === binds[5] && r.id === binds[6]
              )
              if (!row) return { meta: { changes: 0 } }
              row.name = binds[0] as string
              row.host_url = binds[1] as string
              row.ch_user = binds[2] as string
              row.encrypted_payload = binds[3] as string
              row.updated_at = binds[4] as number
              return { meta: { changes: 1 } }
            }
            if (sql.includes('DELETE FROM user_connections')) {
              const index = rows.findIndex(
                (r) => r.user_id === binds[0] && r.id === binds[1]
              )
              if (index === -1) return { meta: { changes: 0 } }
              rows.splice(index, 1)
              return { meta: { changes: 1 } }
            }
            throw new Error(sql)
          },
        }
      },
    }
  },
}

const realPlatform = { ...(await import('@chm/platform')) }

mock.module('@chm/platform', () => ({
  getPlatformBindings: () => ({ getD1Database: () => fakeDb }),
}))

// Restore the real module so this mock never leaks into other test files.
afterAll(() => {
  mock.module('@chm/platform', () => ({ ...realPlatform }))
})

const { D1ConnectionStore } = await import('../d1-store')
const { encryptCredentials } = await import('../crypto')
const { clearResolveCache } = await import(
  '@/lib/connection-sessions/resolve-cache'
)

async function seed(
  id: string,
  userId: string,
  creds: Parameters<typeof encryptCredentials>[0]
) {
  rows.push({
    id,
    user_id: userId,
    name: id,
    host_url: creds.host,
    ch_user: creds.user,
    host_id: -1,
    engine: creds.kind ?? 'clickhouse',
    encrypted_payload: await encryptCredentials(creds),
    created_at: 1,
    updated_at: 1,
  })
}

beforeEach(() => {
  rows.length = 0
  reads = 0
  failNextRead = null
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
  const store = new D1ConnectionStore()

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
  const store = new D1ConnectionStore()

  failNextRead = new Error('db down')
  await expect(store.getCredentials('u1', 'c1')).rejects.toThrow('db down')

  expect((await store.getCredentials('u1', 'c1'))?.password).toBe('pw')
  expect(reads).toBe(2)
})

test('a miss is not cached', async () => {
  const store = new D1ConnectionStore()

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
  const store = new D1ConnectionStore()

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
  const store = new D1ConnectionStore()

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
  const store = new D1ConnectionStore()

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
  const store = new D1ConnectionStore()

  const first = await store.getCredentials('u1', 'c1')
  if (!first) throw new Error('expected credentials')
  first.password = 'mutated'

  const second = await store.getCredentials('u1', 'c1')

  expect(second?.password).toBe('pw')
  expect(second).not.toBe(first)
  expect(reads).toBe(1)
})
