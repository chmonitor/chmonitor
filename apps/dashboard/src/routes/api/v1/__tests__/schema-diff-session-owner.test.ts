/**
 * Cloud-mode ownership binding on the merged-diff host path.
 *
 * A browser-connection session token is a bearer credential for stored
 * ClickHouse credentials, so through schema-diff it must only resolve for the
 * user who minted it. Self-hosted (no user id) keeps the unowned flow.
 *
 * Mocks are process-global, so this file mocks the auth seams before importing
 * the route module and relies on `bun test --isolate` to keep them local.
 */

import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'

const USER_A = 'user_owner_a'
const USER_B = 'user_owner_b'

let currentUser = USER_A

mock.module('cloudflare:workers', () => ({ env: {} }))
mock.module('@/lib/api/server-env', () => ({
  bridgeClickHouseEnv: () => undefined,
}))
mock.module('@/lib/conversation-store/auth', () => ({
  resolveUserId: async () => currentUser,
}))
mock.module('@/lib/auth/api-guard', () => ({
  isAuthenticatedRequest: async () => true,
  hasValidChmApiKey: async () => false,
  verifiedChmApiKeySub: async () => null,
  jsonError: (message: string, status: number) =>
    Response.json({ error: message }, { status }),
}))
mock.module('@/lib/connection-query/execute-connection-table', () => ({
  executeConnectionTableConfig: async () => ({ data: [] }),
}))

const { Route } = await import('../schema-diff')
const { createConnectionSession } = await import(
  '@/lib/connection-sessions/store'
)
const { toSessionPayload } = await import(
  '@/lib/connection-query/resolve-credentials'
)

type Handler = (ctx: { request: Request }) => Promise<Response>

const handlers = (
  Route.options.server as { handlers: { GET: Handler; POST: Handler } }
).handlers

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

async function schemaDiffAs(
  user: string,
  sessionToken: string
): Promise<{ hosts: { id: number }[] }> {
  currentUser = user
  const res = await handlers.POST({
    request: new Request('http://x/api/v1/schema-diff', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        browserSessions: [{ hostId: -1, name: 'laptop', sessionToken }],
      }),
    }),
  })
  expect(res.status).toBe(200)
  return (await res.json()) as { hosts: { id: number }[] }
}

describe('/api/v1/schema-diff session owner binding', () => {
  test('a session minted by user A is rejected for user B and resolves for A', async () => {
    const session = await createConnectionSession(
      toSessionPayload(CREDENTIALS),
      USER_A
    )

    const asB = await schemaDiffAs(USER_B, session.token)
    expect(asB.hosts.map((h) => h.id)).not.toContain(-1)

    const asA = await schemaDiffAs(USER_A, session.token)
    expect(asA.hosts.map((h) => h.id)).toContain(-1)
  })
})
