/**
 * Client-facing error sanitization for POST /api/v1/browser-connections/sessions.
 *
 * A failed `SELECT 1` probe returns 400 with a stable sanitized bucket — raw
 * driver text (host/port, credential-bearing URLs) must never reach the
 * caller, while the full error still goes to the server-side log.
 */

import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  mock,
  test,
} from 'bun:test'
import { SANITIZED_MESSAGES } from '@/lib/api/error-handler/sanitize-error'

const realLogger = { ...(await import('@chm/logger')) }
const loggedErrors: Array<{ msg: string; err: unknown }> = []
mock.module('@chm/logger', () => ({
  ...realLogger,
  error: (msg: string, err?: unknown) => {
    loggedErrors.push({ msg, err })
  },
}))

const realConnectionClient = {
  ...(await import('@/lib/connection-query/connection-client')),
}
let probeError: unknown
mock.module('@/lib/connection-query/connection-client', () => ({
  ...realConnectionClient,
  queryConnection: async () => {
    throw probeError
  },
}))

const { __handlePostForTests: sessionsPost } = await import('../sessions')

// Restore the real modules so these mocks never leak into other test files.
afterAll(() => {
  mock.module('@chm/logger', () => ({ ...realLogger }))
  mock.module('@/lib/connection-query/connection-client', () => ({
    ...realConnectionClient,
  }))
})

const ENV_KEYS = [
  'CHM_CLOUD_MODE',
  'CHM_DEPLOYMENT_MODE',
  'CHM_AUTH_PROVIDER',
  'CHM_USER_CONNECTIONS_ENCRYPTION_KEY',
] as const
const saved: Record<string, string | undefined> = {}

beforeEach(() => {
  for (const key of ENV_KEYS) saved[key] = process.env[key]
  delete process.env.CHM_CLOUD_MODE
  delete process.env.CHM_DEPLOYMENT_MODE
  delete process.env.CHM_AUTH_PROVIDER
  process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY =
    'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
  loggedErrors.length = 0
  probeError = undefined
})

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key]
    else process.env[key] = saved[key]
  }
})

function postSessions(): Request {
  return new Request(
    'https://dash.example.com/api/v1/browser-connections/sessions',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        host: 'http://8.8.8.8:8123',
        user: 'default',
        password: 'secret',
      }),
    }
  )
}

interface SessionsErrorBody {
  success: boolean
  error: { message: string }
}

describe('POST /api/v1/browser-connections/sessions — sanitized probe errors', () => {
  test('driver error with host/port and credential-like URL is not reflected verbatim', async () => {
    const raw =
      'Code: 210. DB::NetException: Connection refused ' +
      '(clickhouse-internal.example:8123) — ' +
      'url=http://admin:s3cret@clickhouse-internal.example:8123/?password=s3cret'
    probeError = new Error(raw)

    const res = await sessionsPost(postSessions())

    expect(res.status).toBe(400)
    const body = (await res.json()) as SessionsErrorBody
    expect(body).toEqual({
      success: false,
      error: { message: SANITIZED_MESSAGES.GENERIC },
    })
    const serialized = JSON.stringify(body)
    expect(serialized).not.toContain('clickhouse-internal.example')
    expect(serialized).not.toContain('8123')
    expect(serialized).not.toContain('admin')
    expect(serialized).not.toContain('s3cret')

    // The full error stays in the server-side log for operators.
    const logged = loggedErrors.find((entry) =>
      entry.msg.includes('/api/v1/browser-connections/sessions')
    )
    expect(logged).toBeDefined()
    expect(String(logged?.err)).toContain(raw)
  })

  test('sanitized detail is preserved for a classified driver error', async () => {
    probeError = new Error(
      'Code: 516. DB::Exception: default: Access denied for user default ' +
        '(clickhouse-internal.example:8123)'
    )

    const res = await sessionsPost(postSessions())

    expect(res.status).toBe(400)
    const body = (await res.json()) as SessionsErrorBody
    expect(body).toEqual({
      success: false,
      error: { message: SANITIZED_MESSAGES.PERMISSION },
    })
    expect(JSON.stringify(body)).not.toContain('clickhouse-internal.example')
  })

  test('non-Error throw falls back to a generic message and is still logged', async () => {
    probeError = 'raw driver failure http://admin:s3cret@10.0.0.5:8123'

    const res = await sessionsPost(postSessions())

    expect(res.status).toBe(400)
    const body = (await res.json()) as SessionsErrorBody
    expect(body).toEqual({
      success: false,
      error: { message: 'Connection failed' },
    })
    const logged = loggedErrors.find((entry) =>
      entry.msg.includes('/api/v1/browser-connections/sessions')
    )
    expect(logged).toBeDefined()
    expect(logged?.err).toBe(probeError)
  })
})
