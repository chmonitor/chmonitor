/**
 * markConsumed has three outcomes. A store failure must not look like a used
 * code: the CLI stops polling on invalid_grant, so 'error' answers 500
 * server_error (RFC 8628) and only a lost race answers invalid_grant.
 */
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import * as store from '@/lib/auth/device-code-store'

const { __handlePostForTests: tokenPost } = await import('../token')

const KEYS = [
  'CHM_DEVICE_LOGIN',
  'CHM_API_KEY_SECRET',
  'CHM_CLOUD_MODE',
] as const
const saved: Record<string, string | undefined> = {}

beforeEach(async () => {
  for (const k of KEYS) saved[k] = process.env[k]
  store.__resetDeviceCodeMemoryForTests()
  process.env.CHM_DEVICE_LOGIN = 'true'
  process.env.CHM_API_KEY_SECRET = 'test-device-login-secret-at-least-32-chars'
  process.env.CHM_CLOUD_MODE = 'false'
  const now = Date.now()
  await store.insertDeviceCode({
    deviceCode: 'dev-tok',
    userCode: 'TOKE-N123',
    clientId: 'chm-cli',
    createdAt: now,
    expiresAt: now + 600_000,
  })
  await store.approveUserCode('TOKE-N123', 'self-hosted')
})
afterEach(() => {
  store.__resetDeviceCodeMemoryForTests()
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})

function post(): Promise<Response> {
  return tokenPost(
    new Request('https://dash.example.com/api/v1/auth/token', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'device_code',
        device_code: 'dev-tok',
      }),
    })
  )
}

describe('token consume outcomes', () => {
  test('store error is 500 server_error, not invalid_grant', async () => {
    const spy = spyOn(store, 'markConsumed').mockResolvedValue('error')
    try {
      const res = await post()
      expect(res.status).toBe(500)
      expect(((await res.json()) as { error: string }).error).toBe(
        'server_error'
      )
    } finally {
      spy.mockRestore()
    }
  })

  test('lost race keeps invalid_grant', async () => {
    const spy = spyOn(store, 'markConsumed').mockResolvedValue('raced')
    try {
      const res = await post()
      expect(res.status).toBe(400)
      expect(((await res.json()) as { error: string }).error).toBe(
        'invalid_grant'
      )
    } finally {
      spy.mockRestore()
    }
  })
})
