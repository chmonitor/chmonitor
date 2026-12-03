/**
 * postToResponseUrl must not follow a redirect: the host allowlist and SSRF
 * guard only validate the URL it was given.
 */

import { afterAll, describe, expect, mock, test } from 'bun:test'

const realHostUrl = {
  ...(await import('@/lib/browser-connections/host-url')),
}
mock.module('@/lib/browser-connections/host-url', () => ({
  ...realHostUrl,
  validateHostUrl: async () => null,
}))

afterAll(() => {
  mock.module('@/lib/browser-connections/host-url', () => ({ ...realHostUrl }))
})

const { postToResponseUrl } = await import('./api')

describe('postToResponseUrl redirects', () => {
  test('a 302 is a failed send and the request is manual', async () => {
    const realFetch = globalThis.fetch
    const modes: Array<RequestRedirect | undefined> = []
    globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
      modes.push(init?.redirect)
      return new Response(null, {
        status: 302,
        headers: { Location: 'http://169.254.169.254/' },
      })
    }) as unknown as typeof fetch
    try {
      const ok = await postToResponseUrl('https://hooks.slack.com/actions/x', {
        text: 'hi',
      })
      expect(ok).toBe(false)
      expect(modes).toEqual(['manual'])
    } finally {
      globalThis.fetch = realFetch
    }
  })
})
