/**
 * Outbound PeerDB fetches validate the target URL, so they must not follow a
 * redirect to an unvalidated location.
 */
import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'

const envBindings: Record<string, string | undefined> = {}
mock.module('cloudflare:workers', () => ({ env: envBindings }))

const { __handleForTests: proxy } = await import('../$')
const { __handlePostForTests: validate } = await import('../validate')

const realFetch = globalThis.fetch
let inits: (RequestInit | undefined)[] = []

beforeEach(() => {
  inits = []
  envBindings.PEERDB_API_URL = 'http://peerdb.test:8113'
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    inits.push(init)
    return Response.json({ version: 'v0' })
  }) as typeof fetch
})
afterEach(() => {
  globalThis.fetch = realFetch
  delete envBindings.PEERDB_API_URL
})

describe('peerdb outbound fetch does not follow redirects', () => {
  test('proxy handle() sends redirect: error', async () => {
    const res = await proxy(
      'GET',
      new Request('http://localhost/api/v1/peerdb/version'),
      'version'
    )
    expect(res.status).toBe(200)
    expect(inits).toHaveLength(1)
    expect(inits[0]?.redirect).toBe('error')
  })

  test('validate handlePost() sends redirect: error', async () => {
    const res = await validate(
      new Request('http://localhost/api/v1/peerdb/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiUrl: 'http://93.184.216.34:8113' }),
      })
    )
    expect(res.status).toBe(200)
    expect(inits).toHaveLength(1)
    expect(inits[0]?.redirect).toBe('error')
  })
})
