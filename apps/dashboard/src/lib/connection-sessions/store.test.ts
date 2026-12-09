/**
 * Owner binding for browser-connection session tokens.
 *
 * A session token is a bearer credential for stored ClickHouse credentials,
 * so `resolveConnectionSession` must only hand it back to the user it was
 * minted for. A session stored WITHOUT an owner is not a wildcard: when the
 * caller can be identified, an ownerless token is rejected too.
 */

import type { ConnectionSessionPayload } from './types'

import { createConnectionSession, resolveConnectionSession } from './store'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'

function payload(): ConnectionSessionPayload {
  return {
    credentials: {
      host: 'https://clickhouse.example.com:8443',
      user: 'default',
      password: 'secret',
    },
    fingerprint: 'https://clickhouse.example.com:8443|default',
  }
}

describe('connection session owner binding', () => {
  const ORIGINAL_ENCRYPTION_KEY =
    process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY

  beforeEach(() => {
    // 32 zero bytes, base64 — createConnectionSession encrypts its payload.
    process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY =
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
  })

  afterEach(() => {
    if (ORIGINAL_ENCRYPTION_KEY === undefined) {
      delete process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY
    } else {
      process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY = ORIGINAL_ENCRYPTION_KEY
    }
  })

  test('the owning user resolves its own session', async () => {
    const { token } = await createConnectionSession(payload(), 'u1')

    expect(await resolveConnectionSession(token, undefined, 'u1')).toEqual(
      payload()
    )
  })

  test('another user cannot resolve the session', async () => {
    const { token } = await createConnectionSession(payload(), 'u1')

    expect(await resolveConnectionSession(token, undefined, 'u2')).toBeNull()
  })

  test('an ownerless session is rejected when an owner is expected', async () => {
    const { token } = await createConnectionSession(payload(), null)

    expect(await resolveConnectionSession(token, undefined, 'u1')).toBeNull()
  })

  test('the OSS path still resolves an ownerless session', async () => {
    const { token } = await createConnectionSession(payload(), null)

    expect(await resolveConnectionSession(token)).toEqual(payload())
    expect(await resolveConnectionSession(token, undefined, null)).toEqual(
      payload()
    )
  })
})
