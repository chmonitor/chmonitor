/**
 * deliverReport must not follow a redirect from the owner's webhook URL: the
 * SSRF guard validates only the URL it was given, so a 3xx hop would reach an
 * unvalidated address.
 */

import type { WeeklyReport } from './weekly-report'

import { afterAll, describe, expect, mock, test } from 'bun:test'

const realChannelResolve = {
  ...(await import('@/lib/health/server-channel-resolve')),
}
mock.module('@/lib/health/server-channel-resolve', () => ({
  ...realChannelResolve,
  resolveServerChannels: async () => ({
    channelSettings: {},
    webhookUrl: 'https://93.184.216.34/hook',
  }),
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

describe('deliverReport redirects', () => {
  test('a 302 from the webhook is a failed send and the request is manual', async () => {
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
