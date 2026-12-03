import {
  assertNotRedirect,
  fetchNoRedirect,
  RedirectBlockedError,
} from './no-redirect-fetch'
import { afterEach, describe, expect, test } from 'bun:test'

const originalFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = originalFetch
})

function stub(response: () => Response) {
  const inits: (RequestInit | undefined)[] = []
  globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
    inits.push(init)
    return response()
  }) as typeof fetch
  return inits
}

describe('fetchNoRedirect', () => {
  test('sends redirect: manual, never the error mode (unsupported on Workers)', async () => {
    const inits = stub(() => new Response('ok'))
    await fetchNoRedirect('https://example.test/', { redirect: 'follow' })
    expect(inits[0]?.redirect).toBe('manual')
  })

  test('passes a 200 response through', async () => {
    stub(() => new Response('ok', { status: 200 }))
    const res = await fetchNoRedirect('https://example.test/')
    expect(await res.text()).toBe('ok')
  })

  test.each([
    301, 302, 303, 307, 308,
  ])('rejects a %d redirect', async (status) => {
    stub(
      () =>
        new Response(null, {
          status,
          headers: { Location: 'http://169.254.169.254/' },
        })
    )
    const err = await fetchNoRedirect('https://example.test/').catch((e) => e)
    expect(err).toBeInstanceOf(RedirectBlockedError)
    expect(err.status).toBe(status)
  })

  test('passes a 304 Not Modified through, since it is not a redirect', async () => {
    stub(() => new Response(null, { status: 304 }))
    const res = await fetchNoRedirect('https://example.test/')
    expect(res.status).toBe(304)
  })

  test('passes a 304 through assertNotRedirect', () => {
    const notModified = new Response(null, { status: 304 })
    expect(assertNotRedirect(notModified)).toBe(notModified)
  })

  test('rejects an opaqueredirect response', () => {
    const opaque = { type: 'opaqueredirect', status: 0, body: null } as Response
    expect(() => assertNotRedirect(opaque)).toThrow(RedirectBlockedError)
  })

  test('uses the injected fetch when given', async () => {
    const seen: string[] = []
    const impl = (async (input: unknown) => {
      seen.push(String(input))
      return new Response('ok')
    }) as typeof fetch
    await fetchNoRedirect('https://example.test/x', undefined, impl)
    expect(seen).toEqual(['https://example.test/x'])
  })
})
