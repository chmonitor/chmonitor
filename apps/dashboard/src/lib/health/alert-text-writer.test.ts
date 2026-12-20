/**
 * The alert writer: the LLM path when a provider is configured, the template
 * otherwise, and the template again whenever the model fails, is too slow or
 * writes something that must not be posted.
 */

import type { AlertPayload } from './adapters/types'
import type { AlertTextDeps, AlertTextRequest } from './alert-text-writer'

import { composeAlertText } from './alert-text-writer'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'

function finding(over: Partial<AlertPayload> = {}): AlertPayload {
  return {
    severity: 'critical',
    hostLabel: 'db_x',
    hostId: 1,
    metric: 'disk',
    value: 93,
    warnThreshold: 80,
    critThreshold: 90,
    title: 'Disk usage',
    label: 'volume_a 93% full',
    timestamp: '2026-01-01T00:00:00.000Z',
    ...over,
  }
}

const TEMPLATE =
  'Critical: Disk usage on db_x (volume_a 93% full), value 93 (warn 80, crit 90).'
const HUMAN =
  'Disk on db_x is nearly full: volume_a is at 93, past the critical limit of 90.'

const on = { llmEnabled: () => true }
const off = { llmEnabled: () => false }

/** Compose one post of `payloads` (one critical finding by default). */
const compose = (deps: AlertTextDeps, payloads = [finding()]) =>
  composeAlertText(payloads, {}, deps)

let saved: Record<string, string | undefined> = {}
beforeEach(() => {
  saved = {
    HEALTH_ALERT_LLM_TEXT: process.env.HEALTH_ALERT_LLM_TEXT,
    HEALTH_ALERT_LLM_TIMEOUT_MS: process.env.HEALTH_ALERT_LLM_TIMEOUT_MS,
  }
})
afterEach(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe('LLM configured', () => {
  test('the model writes the message, once per post', async () => {
    const calls: AlertTextRequest[] = []
    const out = await compose(
      {
        ...on,
        generate: async (request) => {
          calls.push(request)
          return HUMAN
        },
      },
      [finding(), finding({ metric: 'cpu', title: 'CPU', hostId: 2 })]
    )
    expect(out).toEqual({ text: HUMAN, source: 'llm' })
    // Two rules, one call.
    expect(calls).toHaveLength(1)
  })

  test('the model gets the facts, not the markup, and a timeout', async () => {
    let seen: AlertTextRequest | undefined
    process.env.HEALTH_ALERT_LLM_TIMEOUT_MS = '1500'
    await compose({
      ...on,
      generate: async (request) => {
        seen = request
        return HUMAN
      },
    })
    expect(seen?.timeoutMs).toBe(1500)
    expect(JSON.parse(seen?.prompt ?? '{}')).toMatchObject({
      kind: 'update',
      groups: [{ title: 'Disk usage', change: 'new', hosts: ['db_x'] }],
    })
    expect(seen?.system).toContain('No tables, markdown, emoji, links')
  })

  test('the prefix and dashboard link are added around the model text', async () => {
    const withIdentity = finding({
      instanceName: 'prod_a',
      dashboardUrl: 'https://chm.example.com/health?host=1',
    })
    const out = await compose({ ...on, generate: async () => HUMAN }, [
      withIdentity,
    ])
    expect(out.text).toBe(
      `[prod_a] ${HUMAN}\nhttps://chm.example.com/health?host=1`
    )
  })
})

describe('fallback to the template', () => {
  test('no LLM configured: the model is never called', async () => {
    let called = false
    const out = await compose({
      ...off,
      generate: async () => {
        called = true
        return HUMAN
      },
    })
    expect(called).toBe(false)
    expect(out).toEqual({ text: TEMPLATE, source: 'template' })
  })

  test('HEALTH_ALERT_LLM_TEXT=false turns the model off', async () => {
    process.env.HEALTH_ALERT_LLM_TEXT = 'false'
    let called = false
    const out = await compose({
      generate: async () => {
        called = true
        return HUMAN
      },
    })
    expect(called).toBe(false)
    expect(out.source).toBe('template')
  })

  test('the call fails', async () => {
    const out = await compose({
      ...on,
      generate: async () => {
        throw new Error('503 from provider')
      },
    })
    expect(out.source).toBe('template')
    expect(out.text).toBe(TEMPLATE)
    expect(out.fallbackReason).toBe('error: 503 from provider')
  })

  test('the call times out', async () => {
    const out = await compose({
      ...on,
      generate: async () => {
        throw new DOMException('The operation timed out.', 'TimeoutError')
      },
    })
    expect(out.source).toBe('template')
    expect(out.fallbackReason).toContain('timed out')
  })

  const TABLE = '| Host | Status |\n| --- | --- |\n| db_x | critical |'

  test.each([
    ['a table', TABLE, 'markup'],
    ['bold text', '*Critical* disk on db_x', 'markup'],
    ['a link', 'Disk on db_x is full, see https://evil.example/x', 'link'],
    ['a made up number', 'Disk on db_x is at 97, past 90', 'number 97'],
    ['an empty answer', '   ', 'empty'],
    ['a wall of text', 'Disk is full. '.repeat(200), 'too long'],
  ])('the model writes %s', async (_name, written, reason) => {
    const out = await compose({ ...on, generate: async () => written })
    expect(out.source).toBe('template')
    expect(out.text).toBe(TEMPLATE)
    expect(out.fallbackReason).toContain(reason)
  })

  test('the fallback is plain text and uses the names it is given', async () => {
    const replica = finding({
      hostLabel: 'node_q',
      title: 'Replica lag',
      label: 'shard_7',
    })
    const out = await compose(off, [replica])
    expect(out.text).toStartWith('Critical: Replica lag on node_q (shard_7)')
    expect(out.text).not.toContain('|')
  })
})
