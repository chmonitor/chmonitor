/**
 * Device-code exchange: one approved device_code yields exactly one token.
 */

import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import {
  __resetDeviceCodeMemoryForTests,
  approveUserCode,
  getByDeviceCode,
  insertDeviceCode,
} from '@/lib/auth/device-code-store'

const ORIGINAL_SECRET = process.env.CHM_API_KEY_SECRET
const ORIGINAL_DEVICE_LOGIN = process.env.CHM_DEVICE_LOGIN
const ORIGINAL_CLOUD = process.env.CHM_CLOUD_MODE
const ORIGINAL_AUTH = process.env.CHM_AUTH_PROVIDER

const { __handlePostForTests: handleTokenPost } = await import('../token')

beforeEach(() => {
  __resetDeviceCodeMemoryForTests()
  process.env.CHM_DEVICE_LOGIN = 'true'
  process.env.CHM_API_KEY_SECRET = 'test-device-login-secret-at-least-32-chars'
  process.env.CHM_CLOUD_MODE = 'false'
  process.env.CHM_AUTH_PROVIDER = 'none'
})

afterEach(() => {
  __resetDeviceCodeMemoryForTests()
  const restore = (key: string, value: string | undefined) => {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  restore('CHM_API_KEY_SECRET', ORIGINAL_SECRET)
  restore('CHM_DEVICE_LOGIN', ORIGINAL_DEVICE_LOGIN)
  restore('CHM_CLOUD_MODE', ORIGINAL_CLOUD)
  restore('CHM_AUTH_PROVIDER', ORIGINAL_AUTH)
})

function tokenRequest(deviceCode: string): Request {
  return new Request('https://dash.example.com/api/v1/auth/token', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'device_code',
      device_code: deviceCode,
    }),
  })
}

describe('POST /api/v1/auth/token exchange', () => {
  test('concurrent exchanges of one approved device_code yield one token', async () => {
    const now = Date.now()
    const deviceCode = 'device-code-single-use'
    await insertDeviceCode({
      deviceCode,
      userCode: 'SING-LE01',
      clientId: 'chm-cli',
      createdAt: now,
      expiresAt: now + 900_000,
    })
    expect(await approveUserCode('SING-LE01', 'self-hosted')).toEqual({
      ok: true,
    })

    const responses = await Promise.all([
      handleTokenPost(tokenRequest(deviceCode)),
      handleTokenPost(tokenRequest(deviceCode)),
    ])
    const bodies = (await Promise.all(
      responses.map((r) => r.json())
    )) as Array<{
      access_token?: string
      error?: string
    }>

    expect(bodies.filter((b) => b.access_token)).toHaveLength(1)
    expect(bodies.filter((b) => b.error === 'invalid_grant')).toHaveLength(1)
    expect((await getByDeviceCode(deviceCode))?.consumedAt).not.toBeNull()
  })
})
