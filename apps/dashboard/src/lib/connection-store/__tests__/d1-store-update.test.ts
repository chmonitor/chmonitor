/**
 * D1ConnectionStore.update() must merge edits into the decrypted envelope, not
 * rebuild it as { host, user, password }: that dropped Postgres fields
 * (kind/port/database/sslmode) and the PeerDB link (#4339).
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

const fakeDb = {
  prepare(sql: string) {
    return {
      bind(...binds: unknown[]) {
        return {
          async first() {
            return rows.find((r) => r.user_id === binds[0] && r.id === binds[1])
          },
          async run() {
            // UPDATE ... SET name=?1, host_url=?2, ch_user=?3, encrypted_payload=?4, updated_at=?5 WHERE user_id=?6 AND id=?7
            if (!sql.includes('UPDATE user_connections')) throw new Error(sql)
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
const { decryptCredentials, encryptCredentials } = await import('../crypto')

async function seed(
  id: string,
  hostUrl: string,
  creds: Parameters<typeof encryptCredentials>[0]
) {
  rows.push({
    id,
    user_id: 'u1',
    name: id,
    host_url: hostUrl,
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
  process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY =
    'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
})

test('user change keeps Postgres kind/port/database/sslmode, bare host and PeerDB link', async () => {
  const pg = {
    kind: 'postgres' as const,
    host: 'db.example.com',
    port: 5432,
    database: 'app',
    sslmode: 'require',
    user: 'readonly',
    password: 'pw',
    peerdbApiUrl: 'https://peerdb.example.com',
    peerdbAuthScheme: 'bearer' as const,
    peerdbAuthSecret: 'tok',
  }
  await seed('pg', 'postgres://db.example.com:5432/app', pg)

  const store = new D1ConnectionStore()
  await store.update('u1', 'pg', { chUser: 'readonly2' })

  expect(await store.getCredentials('u1', 'pg')).toEqual({
    ...pg,
    user: 'readonly2',
  })
})

test('credential update on a Postgres connection keeps its envelope fields', async () => {
  const pg = {
    kind: 'postgres' as const,
    host: 'db.example.com',
    port: 5432,
    database: 'app',
    user: 'u',
    password: 'old',
  }
  await seed('pg', 'postgres://db.example.com:5432/app', pg)

  const store = new D1ConnectionStore()
  await store.update('u1', 'pg', {
    chUser: 'u',
    credentials: {
      host: 'postgres://db.example.com:5432/app',
      user: 'u',
      password: 'new',
    },
  })

  expect(await store.getCredentials('u1', 'pg')).toEqual({
    ...pg,
    password: 'new',
  })
})

test('host change on ClickHouse updates host and keeps the PeerDB link', async () => {
  const ch = {
    host: 'https://a.example.com',
    user: 'default',
    password: 'pw',
    peerdbApiUrl: 'https://peerdb.example.com',
    peerdbAuthSecret: 'tok',
  }
  await seed('ch', ch.host, ch)

  const store = new D1ConnectionStore()
  await store.update('u1', 'ch', { hostUrl: 'https://b.example.com' })

  const stored = await decryptCredentials(rows[0].encrypted_payload)
  expect(stored).toEqual({ ...ch, host: 'https://b.example.com' })
})
