/**
 * Every Slack payload the health builders emit is short plain text: no Block
 * Kit, no tables, no pipe rows, no bold or emoji, and inside the length cap.
 */

import type { AlertPayload } from '../types'

import {
  buildSlackBody,
  buildSlackBotStandingParent,
  buildSlackDigestBody,
  buildWebhookDigestDispatchBody,
  slackTextBody,
} from '../index'
import { slackFormatProblems } from './slack-format'
import { describe, expect, test } from 'bun:test'

const SLACK = 'https://hooks.slack.com/services/T/B/x'

function finding(over: Partial<AlertPayload> = {}): AlertPayload {
  return {
    severity: 'warning',
    hostLabel: 'node-1',
    hostId: 1,
    metric: 'disk-usage',
    value: 82,
    warnThreshold: 80,
    critThreshold: 90,
    title: 'Disk usage',
    label: 'db.events 82% used',
    timestamp: '2026-10-30T02:20:00.000Z',
    dashboardUrl: 'https://chm.example.com/health?host=1',
    runbookUrls: ['https://docs.example.com/disk'],
    ...over,
  }
}

/** n findings across n rules, with long names to push toward the limits. */
const rules = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    finding({
      hostId: i % 3,
      hostLabel: `node-${i % 3}`,
      metric: `rule-${i}`,
      title: `Rule ${i} ${'x'.repeat(300)}`,
      label: `table-${i} ${'y'.repeat(300)}`,
    })
  )
const sameRule = (n: number) =>
  Array.from({ length: n }, (_, i) => finding({ label: `table-${i}` }))

const cases: [string, unknown][] = [
  ['single alert', buildSlackBody(finding())],
  [
    'single critical alert',
    buildSlackBody(finding({ severity: 'critical', value: 95 })),
  ],
  ['recovery', buildSlackBody(finding({ severity: 'recovery', value: 40 }))],
  [
    'digest small',
    buildSlackDigestBody([finding(), finding({ metric: 'cpu', title: 'CPU' })]),
  ],
  ['digest large (many rules)', buildSlackDigestBody(rules(60))],
  ['digest large (one rule)', buildSlackDigestBody(sameRule(80))],
  [
    'digest via dispatch selector',
    buildWebhookDigestDispatchBody({ url: SLACK, payloads: rules(8) }).body,
  ],
  ['bot parent open', buildSlackBotStandingParent({ critical: 2, warning: 5 })],
  [
    'bot parent clear',
    buildSlackBotStandingParent({ critical: 0, warning: 0 }),
  ],
]

describe('slack payloads are short plain text', () => {
  for (const [name, body] of cases) {
    test(name, () => {
      expect(slackFormatProblems(body)).toEqual([])
    })
  }
})

describe('the lint itself', () => {
  test('flags Block Kit keys, pipe rows, bold, code, emoji and size', () => {
    const bad = {
      text: `a | b | c *bold* \`code\` ${'z'.repeat(1000)} \u{1F534}`,
      blocks: [{ type: 'table', rows: [] }],
      attachments: [],
    }
    expect(slackFormatProblems(bad)).toEqual([
      'unexpected key "blocks"',
      'unexpected key "attachments"',
      'mrkdwn is not switched off',
      `text is ${bad.text.length} chars, max 900`,
      `table pipe in "${bad.text}"`,
      'bold marker',
      'code marker',
      'emoji',
    ])
  })
})

describe('shape of the messages', () => {
  test('a body is only text and mrkdwn:false', () => {
    expect(Object.keys(buildSlackBody(finding())).sort()).toEqual([
      'mrkdwn',
      'text',
    ])
  })

  test('a digest of many rules lists a few and says how many more', () => {
    const lines = buildSlackDigestBody(rules(8)).text.split('\n')
    // headline, 4 rule lines, the "+N more" line, the dashboard link
    expect(lines).toHaveLength(7)
    expect(lines[0]).toBe('8 new alerts.')
    expect(lines.slice(1, 5).every((l) => l.startsWith('- '))).toBe(true)
    expect(lines[5]).toBe(
      '- +4 more findings in 4 other rules, see the dashboard.'
    )
    expect(lines[6]).toBe('https://chm.example.com/health')
  })

  test('long names are clipped, not dumped', () => {
    const { text } = buildSlackDigestBody(rules(3))
    expect(text.length).toBeLessThan(600)
    expect(text).not.toContain('x'.repeat(100))
  })

  test('hostile text cannot ping or link: angle brackets are escaped', () => {
    const body = slackTextBody('<!channel> <https://evil.example|click> & co')
    expect(body.text).toBe(
      '&lt;!channel&gt; &lt;https://evil.example|click&gt; &amp; co'
    )
  })

  test('standing message: counts, or nothing is open', () => {
    expect(buildSlackBotStandingParent({ critical: 2, warning: 5 }).text).toBe(
      '7 open: 2 critical, 5 warning.'
    )
    expect(buildSlackBotStandingParent({ critical: 0, warning: 0 }).text).toBe(
      'Nothing is open.'
    )
  })
})
