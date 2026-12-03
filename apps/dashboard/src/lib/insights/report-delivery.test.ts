/**
 * deliverReport must not follow a redirect from the owner's webhook URL: the
 * SSRF guard validates only the URL it was given, so a 3xx hop would reach an
 * unvalidated address.
 */

import type { WeeklyReport } from './weekly-report'

import { afterAll, describe, expect, mock, test } from 'bun:test'

let resolved: Record<string, unknown> = {}

const realChannelResolve = {
  ...(await import('@/lib/health/server-channel-resolve')),
}
mock.module('@/lib/health/server-channel-resolve', () => ({
  ...realChannelResolve,
  resolveServerChannels: async () => resolved,
}))

afterAll(() => {
  mock.module('@/lib/health/server-channel-resolve', () => ({
    ...realChannelResolve,
  }))
})

const { deliverReport } = await import('./report-delivery')

const report = {
  summary: { hostLabel: 'prod', period: 'weekly' },
  markdown: '# report',
  html: '<p>report</p>',
} as unknown as WeeklyReport

const webhookOnly = {
  channelSettings: {},
  webhookUrl: 'https://93.184.216.34/hook',
}

async function withFetch(
  handler: (url: string, init?: RequestInit) => Response
): Promise<{
  calls: Array<{ url: string; redirect?: RequestRedirect }>
  restore: () => void
}> {
  const realFetch = globalThis.fetch
  const calls: Array<{ url: string; redirect?: RequestRedirect }> = []
  globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
    calls.push({ url: String(input), redirect: init?.redirect })
    return handler(String(input), init)
  }) as unknown as typeof fetch
  return { calls, restore: () => (globalThis.fetch = realFetch) }
}

describe('deliverReport trust', () => {
  test('a trusted webhook is sent with default redirect handling', async () => {
    resolved = { ...webhookOnly, webhookUrlTrusted: true }
    const f = await withFetch(() => new Response(null, { status: 200 }))
    try {
      const result = await deliverReport('owner-1', report)
      expect(result.channels.webhook).toBe(true)
      expect(f.calls[0]?.redirect).toBeUndefined()
    } finally {
      f.restore()
    }
  })

  test('a trusted webhook on a private address is sent', async () => {
    resolved = {
      channelSettings: {},
      webhookUrl: 'http://10.0.0.5:8080/hook',
      webhookUrlTrusted: true,
    }
    const f = await withFetch(() => new Response(null, { status: 200 }))
    try {
      const result = await deliverReport('owner-1', report)
      expect(result.channels.webhook).toBe(true)
      expect(f.calls.map((c) => c.url)).toEqual(['http://10.0.0.5:8080/hook'])
    } finally {
      f.restore()
    }
  })

  test('a saved webhook on the same private address is not sent', async () => {
    resolved = {
      channelSettings: {},
      webhookUrl: 'http://10.0.0.5:8080/hook',
      webhookUrlTrusted: false,
    }
    const f = await withFetch(() => new Response(null, { status: 200 }))
    try {
      const result = await deliverReport('owner-1', report)
      expect(result.channels.webhook).toBe(false)
      expect(f.calls).toHaveLength(0)
    } finally {
      f.restore()
    }
  })

  test('a saved ntfy URL refuses redirects', async () => {
    resolved = {
      channelSettings: {},
      ntfy: { url: 'https://93.184.216.34/topic' },
      ntfyTrusted: false,
    }
    const f = await withFetch(
      () =>
        new Response(null, {
          status: 302,
          headers: { Location: 'http://169.254.169.254/' },
        })
    )
    try {
      const result = await deliverReport('owner-1', report)
      expect(result.channels.ntfy).toBe(false)
      expect(f.calls.map((c) => c.redirect)).toEqual(['manual'])
    } finally {
      f.restore()
    }
  })

  test('an invalid saved ntfy URL is not sent', async () => {
    resolved = {
      channelSettings: {},
      ntfy: { url: 'http://169.254.169.254/topic' },
      ntfyTrusted: false,
    }
    const f = await withFetch(() => new Response(null, { status: 200 }))
    try {
      const result = await deliverReport('owner-1', report)
      expect(result.channels.ntfy).toBe(false)
      expect(f.calls).toHaveLength(0)
    } finally {
      f.restore()
    }
  })
})

describe('deliverReport redirects', () => {
  test('a 302 from the webhook is a failed send and the request is manual', async () => {
    resolved = webhookOnly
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
      const result = await deliverReport('owner-1', report)
      expect(result.channels.webhook).toBe(false)
      expect(modes).toEqual(['manual'])
    } finally {
      globalThis.fetch = realFetch
    }
  })
})
