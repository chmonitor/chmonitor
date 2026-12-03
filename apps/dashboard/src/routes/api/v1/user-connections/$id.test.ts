/**
 * Tests for PATCH/DELETE /api/v1/user-connections/$id — focused on the audit
 * wiring added for plans/22-audit-log-export.md (connection.updated /
 * connection.deleted). `logSessionEvent` itself (org resolution + no-op
 * behavior) is already fully covered by lib/audit/log-session-event.test.ts,
 * so this file only proves each route calls it with the right event shape —
 * mocked at its LEAF specifier (`@/lib/audit/log-session-event`), never the
 * `@/lib/audit` barrel.
 */

import { beforeEach, describe, expect, mock, test } from 'bun:test'

let logSessionEventImpl = mock((_e: unknown) => Promise.resolve())
mock.module('@/lib/audit/log-session-event', () => ({
  logSessionEvent: (e: unknown) => logSessionEventImpl(e),
}))

mock.module('@/lib/connection-store/server-feature', () => ({
  getUserConnectionsServerConfig: () => ({
    dbStorageEnabled: true,
    requiresAuth: true,
    encryptionConfigured: true,
  }),
}))

const validateHostUrlImpl = mock(async (host: string) =>
  host.startsWith('postgres://') ? 'Only http(s) URLs are allowed' : null
)
mock.module('@/lib/browser-connections/host-url', () => ({
  validateHostUrl: (host: string) => validateHostUrlImpl(host),
  createHostValidationFetch: () => fetch,
}))

let resolveConnectionUserId = mock(async () => 'user_1')
mock.module('@/lib/connection-store/auth', () => ({
  GUEST_USER_ID: 'guest',
  resolveConnectionUserId: () => resolveConnectionUserId(),
}))

let storeUpdate = mock(
  async (_userId: string, _connectionId: string, input: { name?: string }) => ({
    id: 'conn_1',
    hostId: -1000,
    name: input.name ?? 'my-conn',
    hostUrl: 'https://ch.example.com',
    chUser: 'default',
    updatedAt: 2,
  })
)
type Row = { engine: string; hostUrl: string; chUser: string } | null
let storeGet = mock(async (): Promise<Row> => null)
let storeGetCredentials = mock(
  async (): Promise<Record<string, unknown> | null> => null
)
let storeDelete = mock(async (_userId: string, _connectionId: string) => {})
mock.module('@/lib/connection-store/resolve-store', () => ({
  resolveConnectionStore: async () => ({
    list: async () => [],
    get: async () => storeGet(),
    create: async () => {
      throw new Error('not used in this test file')
    },
    update: (userId: string, connectionId: string, input: { name?: string }) =>
      storeUpdate(userId, connectionId, input),
    delete: (userId: string, connectionId: string) =>
      storeDelete(userId, connectionId),
    getCredentials: async () => storeGetCredentials(),
  }),
}))

const {
  __handlePatchForTests: handlePatch,
  __handleDeleteForTests: handleDelete,
} = await import('./$id')

beforeEach(() => {
  logSessionEventImpl = mock(() => Promise.resolve())
  resolveConnectionUserId = mock(async () => 'user_1')
  storeUpdate = mock(
    async (_u: string, _c: string, input: { name?: string }) => ({
      id: 'conn_1',
      hostId: -1000,
      name: input.name ?? 'my-conn',
      hostUrl: 'https://ch.example.com',
      chUser: 'default',
      updatedAt: 2,
    })
  )
  storeDelete = mock(async () => {})
  storeGet = mock(async (): Promise<Row> => null)
  storeGetCredentials = mock(async () => null)
})

describe('PATCH /api/v1/user-connections/$id — audit wiring', () => {
  test('a successful update logs connection.updated:success', async () => {
    const request = new Request(
      'https://dash.example.com/api/v1/user-connections/conn_1',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'renamed' }),
      }
    )

    const res = await handlePatch(request, 'conn_1')

    expect(res.status).toBe(200)
    expect(logSessionEventImpl).toHaveBeenCalledTimes(1)
    expect(logSessionEventImpl.mock.calls[0]?.[0]).toMatchObject({
      userId: 'user_1',
      event: 'connection.updated',
      resource: 'conn_1',
      action: 'update',
      result: 'success',
    })
  })
})

describe('DELETE /api/v1/user-connections/$id — audit wiring', () => {
  test('a successful delete logs connection.deleted:success', async () => {
    const res = await handleDelete('conn_1')

    expect(res.status).toBe(200)
    expect(logSessionEventImpl).toHaveBeenCalledTimes(1)
    expect(logSessionEventImpl.mock.calls[0]?.[0]).toMatchObject({
      userId: 'user_1',
      event: 'connection.deleted',
      resource: 'conn_1',
      action: 'delete',
      result: 'success',
    })
  })

  test('a store failure never reaches logSessionEvent', async () => {
    storeDelete = mock(async () => {
      throw new Error('boom')
    })

    const res = await handleDelete('conn_1')

    expect(res.status).toBe(500)
    expect(logSessionEventImpl).not.toHaveBeenCalled()
  })
})

function patch(body: unknown) {
  return handlePatch(
    new Request('https://dash.example.com/api/v1/user-connections/conn_1', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    'conn_1'
  )
}

const PG_URL = 'postgres://db.example.com:5432/app'
const PG_ENVELOPE = {
  kind: 'postgres',
  host: 'db.example.com',
  user: 'pg',
  password: 'old',
  port: 5432,
  database: 'app',
  sslmode: 'require',
}

describe('PATCH /api/v1/user-connections/$id — Postgres connections', () => {
  beforeEach(() => {
    storeGet = mock(async () => ({
      engine: 'postgres',
      hostUrl: PG_URL,
      chUser: 'pg',
    }))
    storeGetCredentials = mock(async () => ({ ...PG_ENVELOPE }))
  })

  test('unchanged display-URL host with new name and password succeeds and keeps the envelope', async () => {
    const res = await patch({ name: 'renamed', host: PG_URL, password: 'new' })

    expect(res.status).toBe(200)
    const input = storeUpdate.mock.calls[0]?.[2] as {
      hostUrl?: string
      credentials?: Record<string, unknown>
    }
    expect(input.hostUrl).toBeUndefined()
    // Only the changed fields are sent; the store merges the rest of the envelope.
    expect(input.credentials).toEqual({
      host: PG_URL,
      user: 'pg',
      password: 'new',
    })
  })

  test('unchanged envelope host is also accepted', async () => {
    const res = await patch({ host: 'db.example.com', name: 'x' })
    expect(res.status).toBe(200)
    const update = storeUpdate.mock.calls[0]?.[2] as
      | { hostUrl?: string }
      | undefined
    expect(update?.hostUrl).toBeUndefined()
  })

  test('a changed host is rejected with 400 and nothing is written', async () => {
    const res = await patch({ host: 'postgres://other.example.com:5432/app' })

    expect(res.status).toBe(400)
    expect(JSON.stringify(await res.json())).toContain(
      'host cannot be changed for Postgres connections; create a new connection'
    )
    expect(storeUpdate).not.toHaveBeenCalled()
  })
})

describe('PATCH /api/v1/user-connections/$id — ClickHouse connections', () => {
  beforeEach(() => {
    storeGet = mock(async () => ({
      engine: 'clickhouse',
      hostUrl: 'https://ch.example.com',
      chUser: 'u',
    }))
  })

  test('a password-only edit keeps the stored host and user', async () => {
    storeGetCredentials = mock(async () => ({
      host: 'https://ch.example.com',
      user: 'u',
      password: 'old',
    }))
    const res = await patch({ password: 'new' })

    expect(res.status).toBe(200)
    expect(storeUpdate.mock.calls[0]?.[2]).toMatchObject({
      credentials: {
        host: 'https://ch.example.com',
        user: 'u',
        password: 'new',
      },
    })
  })

  test('a host is still validated as an HTTP URL', async () => {
    const res = await patch({ host: 'postgres://x:5432/db' })
    expect(res.status).toBe(400)
    expect(storeUpdate).not.toHaveBeenCalled()
  })

  test('a host change without a password is rejected and nothing is written', async () => {
    storeGetCredentials = mock(async () => ({
      host: 'https://ch.example.com',
      user: 'u',
      password: 'old',
    }))
    const res = await patch({ host: 'https://new.example.com', user: 'u' })

    expect(res.status).toBe(400)
    expect(JSON.stringify(await res.json())).toContain(
      'Re-enter the password when changing the host'
    )
    expect(storeUpdate).not.toHaveBeenCalled()
  })

  test('a host change with a password replaces the stored credentials', async () => {
    storeGetCredentials = mock(async () => ({
      host: 'https://ch.example.com',
      user: 'u',
      password: 'old',
    }))
    const res = await patch({ host: 'https://new.example.com', password: 'p' })

    expect(res.status).toBe(200)
    // The user is not in the body, so the stored user is kept.
    expect(storeUpdate.mock.calls[0]?.[2]).toMatchObject({
      hostUrl: 'https://new.example.com',
      credentials: {
        host: 'https://new.example.com',
        user: 'u',
        password: 'p',
      },
    })
  })

  test('the same host (even with a trailing slash) without a password keeps the stored credentials', async () => {
    storeGetCredentials = mock(async () => ({
      host: 'https://ch.example.com',
      user: 'u',
      password: 'old',
    }))
    const res = await patch({ host: 'https://ch.example.com/', name: 'x' })

    expect(res.status).toBe(200)
    const input = storeUpdate.mock.calls[0]?.[2] as {
      credentials?: unknown
    }
    expect(input.credentials).toBeUndefined()
  })

  test('a host change with password writes hostUrl and credentials', async () => {
    const res = await patch({
      host: 'https://new.example.com',
      user: 'u',
      password: 'p',
    })
    expect(res.status).toBe(200)
    expect(storeUpdate.mock.calls[0]?.[2]).toMatchObject({
      hostUrl: 'https://new.example.com',
      credentials: {
        host: 'https://new.example.com',
        user: 'u',
        password: 'p',
      },
    })
  })
})

describe('PATCH /api/v1/user-connections/$id — connection edit host compare', () => {
  beforeEach(() => {
    storeGet = mock(async () => ({
      engine: 'clickhouse',
      hostUrl: 'https://ch.example.com',
      chUser: 'u',
    }))
    storeGetCredentials = mock(async () => ({
      host: 'https://ch.example.com',
      user: 'u',
      password: 'old',
    }))
  })

  test.each([
    'HTTPS://CH.Example.com',
    'https://ch.example.com:443',
    'https://ch.example.com:443/',
    ' https://CH.EXAMPLE.COM/ ',
  ])('equivalent form %p needs no password', async (host) => {
    const res = await patch({ host, name: 'x' })

    expect(res.status).toBe(200)
    const input = storeUpdate.mock.calls[0]?.[2] as { credentials?: unknown }
    expect(input.credentials).toBeUndefined()
  })

  test.each([
    'https://other.example.com',
    'https://ch.example.com:8443',
    'http://ch.example.com',
    'https://user:pw@ch.example.com',
    'https://user@ch.example.com',
    'https://ch.example.com/path',
    'https://ch.example.com/?a=1',
  ])('different host %p still needs the password', async (host) => {
    const res = await patch({ host })

    expect(res.status).toBe(400)
    expect(JSON.stringify(await res.json())).toContain(
      'Re-enter the password when changing the host'
    )
    expect(storeUpdate).not.toHaveBeenCalled()
  })

  test('a whitespace-only host leaves the stored host unchanged', async () => {
    const res = await patch({ host: '   ', name: 'x' })

    expect(res.status).toBe(200)
    const input = storeUpdate.mock.calls[0]?.[2] as {
      hostUrl?: string
      credentials?: unknown
    }
    expect(input.hostUrl).toBeUndefined()
    expect(input.credentials).toBeUndefined()
  })

  test('a whitespace-only user leaves the stored user unchanged', async () => {
    const res = await patch({ user: '  ', name: 'x' })

    expect(res.status).toBe(200)
    const input = storeUpdate.mock.calls[0]?.[2] as { chUser?: string }
    expect(input.chUser).toBeUndefined()
  })

  test('a whitespace-only name leaves the stored name unchanged', async () => {
    const res = await patch({ name: '  ' })

    expect(res.status).toBe(200)
    const input = storeUpdate.mock.calls[0]?.[2] as { name?: string }
    expect(input.name).toBeUndefined()
  })
})
