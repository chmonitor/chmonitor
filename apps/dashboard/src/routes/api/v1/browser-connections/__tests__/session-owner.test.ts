/**
 * Cloud-mode ownership binding for browser-connection session tokens.
 *
 * In cloud mode these routes require sign-in, so a minted session is bound to
 * the signed-in user and can only be resolved by that same user. The OSS flow
 * (no user id) is unchanged.
 *
 * Mocks are process-global, so this file mocks the auth seams before importing
 * the route modules and relies on `bun test --isolate` to keep them local.
 */

import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'

const OWNER = 'user_owner_test'

mock.module('@/lib/conversation-store/auth', () => ({
  resolveUserId: async () => OWNER,
}))
mock.module('@/lib/auth/api-guard', () => ({
  isAuthenticatedRequest: async () => true,
  hasValidChmApiKey: async () => false,
  jsonError: (message: string, status: number) =>
    Response.json({ error: message }, { status }),
}))
mock.module('@/lib/connection-query/connection-client', () => ({
  queryConnection: async () => undefined,
}))
mock.module('@clickhouse/client-web', () => ({
  createClient: () => ({
    query: async () => ({
      json: async () => [{ one: 1 }],
      query_id: 'test-query-id',
    }),
  }),
}))

const { __handlePostForTests: sessionsPost } = await import('../sessions')
const { __handlePostForTests: proxyPost } = await import('../proxy')
const { createConnectionSession, resolveConnectionSession } = await import(
  '@/lib/connection-sessions/store'
)
const { toSessionPayload } = await import(
  '@/lib/connection-query/resolve-credentials'
)

const CREDENTIALS = {
  host: 'http://8.8.8.8:8123',
  user: 'default',
  password: 'secret',
}

const ENV_KEYS = [
  'CHM_CLOUD_MODE',
  'CHM_AUTH_PROVIDER',
  'CHM_USER_CONNECTIONS_ENCRYPTION_KEY',
] as const
const saved: Record<string, string | undefined> = {}

beforeEach(() => {
  for (const key of ENV_KEYS) saved[key] = process.env[key]
  process.env.CHM_CLOUD_MODE = 'true'
  process.env.CHM_AUTH_PROVIDER = 'clerk'
  process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY =
    'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
})

afterEach(() => {
  mock.restore()
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key]
    else process.env[key] = saved[key]
  }
})

function post(path: string, body: unknown): Request {
  return new Request(
    `https://dash.example.com/api/v1/browser-connections/${path}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }
  )
}

describe('sessions: owner binding', () => {
  test('mints the session for the signed-in user, and only that user resolves it', async () => {
    const res = await sessionsPost(
      post('sessions', {
        host: CREDENTIALS.host,
        user: CREDENTIALS.user,
        password: CREDENTIALS.password,
      })
    )

    expect(res.status).toBe(200)
    const body = (await res.json()) as { data: { sessionToken: string } }

    expect(
      await resolveConnectionSession(body.data.sessionToken, undefined, OWNER)
    ).not.toBeNull()
    expect(
      await resolveConnectionSession(
        body.data.sessionToken,
        undefined,
        'someone-else'
      )
    ).toBeNull()
  })
})

describe('proxy: owner binding', () => {
  test('resolves a session minted by the signed-in user', async () => {
    const session = await createConnectionSession(
      toSessionPayload(CREDENTIALS),
      OWNER
    )

    const res = await proxyPost(
      post('proxy', { sessionToken: session.token, query: 'SELECT 1' })
    )

    expect(res.status).toBe(200)
  })

  test('rejects a session minted by another user', async () => {
    const session = await createConnectionSession(
      toSessionPayload(CREDENTIALS),
      'another-user'
    )

    const res = await proxyPost(
      post('proxy', { sessionToken: session.token, query: 'SELECT 1' })
    )

    expect(res.status).toBe(400)
  })

  test('rejects an ownerless session', async () => {
    const session = await createConnectionSession(
      toSessionPayload(CREDENTIALS),
      null
    )

    const res = await proxyPost(
      post('proxy', { sessionToken: session.token, query: 'SELECT 1' })
    )

    expect(res.status).toBe(400)
  })
})
