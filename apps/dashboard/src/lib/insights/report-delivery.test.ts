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
  calls: Array<{
    url: string
    redirect?: RequestRedirect
    headers?: HeadersInit
  }>
  restore: () => void
}> {
  const realFetch = globalThis.fetch
  const calls: Array<{
    url: string
    redirect?: RequestRedirect
    headers?: HeadersInit
  }> = []
  globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
    calls.push({
      url: String(input),
      redirect: init?.redirect,
      headers: init?.headers,
    })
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

describe('deliverReport ntfy title header', () => {
  test('a non-ASCII report subject is sanitized in the ntfy Title header', async () => {
    resolved = {
      channelSettings: {},
      ntfy: { url: 'https://93.184.216.34/topic' },
      ntfyTrusted: true,
    }
    const unicodeReport = {
      summary: { hostLabel: 'prod-ünïcode', period: 'weekly' },
      markdown: '# report',
      html: '<p>report</p>',
    } as unknown as WeeklyReport
    const f = await withFetch(() => new Response(null, { status: 200 }))
    try {
      const result = await deliverReport('owner-1', unicodeReport)
      // The post is attempted, not skipped.
      expect(result.channels.ntfy).toBe(true)
      expect(f.calls).toHaveLength(1)
      const title = new Headers(f.calls[0]?.headers).get('Title') ?? ''
      expect(title.length).toBeGreaterThan(0)
      expect(title).toMatch(/^[\x20-\x7e]*$/)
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

describe('deliverReport Slack webhook', () => {
  const slackReport = {
    summary: {
      hostId: 0,
      hostLabel: 'prod <eu>',
      period: 'weekly',
      weekStart: '2026-11-26',
      weekEnd: '2026-12-03',
      totalFindings: 9,
      bySeverity: { critical: 2, warning: 3, info: 4 },
      byCategory: {},
      queryActivity: { totalQueries: 12345, failedQueries: 7 },
      topFindings: Array.from({ length: 5 }, (_, i) => ({
        severity: i === 0 ? 'critical' : 'warning',
        category: 'storage',
        title: `Finding ${i} & more`,
        detail: 'x'.repeat(400),
        metric: 'm',
        generatedAt: '',
      })),
    },
    markdown: '# Weekly **report**\n1. a',
    html: '<p>report</p>',
  } as unknown as WeeklyReport

  async function sentBody(url: string, trusted: boolean) {
    resolved = {
      channelSettings: {},
      webhookUrl: url,
      webhookUrlTrusted: trusted,
    }
    let body = ''
    const f = await withFetch((_u, init) => {
      body = String(init?.body)
      return new Response(null, { status: 200 })
    })
    try {
      await deliverReport('owner-1', slackReport)
    } finally {
      f.restore()
    }
    return JSON.parse(body) as Record<string, unknown>
  }

  test('a Slack webhook gets Block Kit with no markdown or tables', async () => {
    const body = await sentBody('https://hooks.slack.com/services/T/B/x', true)
    const blocks = body.blocks as Array<Record<string, unknown>>
    expect(blocks.map((b) => b.type)).toEqual([
      'header',
      'section',
      'section',
      'context',
    ])
    expect(typeof body.text).toBe('string')
    expect(body.content).toBeUndefined()
    const fields = blocks[1]?.fields as Array<{ text: string }>
    expect(fields.length).toBeGreaterThanOrEqual(2)
    expect(fields.length).toBeLessThanOrEqual(10)
    const all = JSON.stringify(body)
    expect(all).not.toContain('**')
    expect(all).not.toMatch(/\\n#/)
    expect(all).not.toContain(' | ')
    // free text is escaped
    expect(all).toContain('Finding 0 &amp; more')
    for (const b of blocks) {
      const t = (b.text as { text: string } | undefined)?.text ?? ''
      expect(t.length).toBeLessThanOrEqual(3000)
    }
    expect(blocks.length).toBeLessThanOrEqual(50)
    const bullets = (blocks[2]?.text as { text: string }).text
    expect(bullets.split('\n').filter((l) => l.startsWith('• '))).toHaveLength(
      5
    )
    expect(bullets).toContain('_+4 more_')
  })

  test('a lookalike host is not treated as Slack', async () => {
    const body = await sentBody('https://hooks.slack.com.evil.test/x', true)
    expect(body.blocks).toBeUndefined()
    expect(body.content).toBe('# Weekly **report**\n1. a')
  })

  test('a non-Slack webhook still gets { text, content } markdown', async () => {
    const body = await sentBody('https://93.184.216.34/hook', false)
    expect(body).toEqual({
      text: '# Weekly **report**\n1. a',
      content: '# Weekly **report**\n1. a',
    })
  })
})
