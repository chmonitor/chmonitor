import type { FindingContext } from './finding-context'

import {
  buildStormSummary,
  createStormGuard,
  secretFingerprint,
} from './storm-guard'
import { describe, expect, test } from 'bun:test'

function finding(
  title: string,
  over: Partial<FindingContext> = {}
): FindingContext {
  return {
    hostId: 1,
    hostLabel: 'ch-1',
    ruleId: title,
    ruleTitle: title,
    label: 'x',
    value: 1,
    effective: 'warning',
    isRecovery: false,
    decision: {
      notify: true,
      kind: 'new',
      severity: 'warning',
      previousSeverity: 'ok',
    },
    text: title,
    ...over,
  }
}

describe('createStormGuard', () => {
  test('admits up to max per destination and counts destinations apart', () => {
    const g = createStormGuard(2)
    const send = async () => true
    expect(g.admit('a', finding('1'), send)).toBe(true)
    expect(g.admit('a', finding('2'), send)).toBe(true)
    expect(g.admit('a', finding('3'), send)).toBe(false)
    expect(g.admit('b', finding('3'), send)).toBe(true)
    expect(g.cappedCount).toBe(1)
  })

  test('max 0 admits everything', () => {
    const g = createStormGuard(0)
    for (let i = 0; i < 50; i++)
      expect(g.admit('a', finding(String(i)), async () => true)).toBe(true)
    expect(g.cappedCount).toBe(0)
  })

  test('flush sends one summary per capped destination, then clears', async () => {
    const g = createStormGuard(1)
    const got: Record<string, number> = {}
    const sender = (k: string) => async (s: { count: number }) => {
      got[k] = s.count
      return true
    }
    for (const t of ['1', '2', '3']) g.admit('a', finding(t), sender('a'))
    for (const t of ['1', '2']) g.admit('b', finding(t), sender('b'))
    expect(await g.flush()).toBe(2)
    expect(got).toEqual({ a: 2, b: 1 })
    expect(await g.flush()).toBe(0)
  })

  test('a throwing sender does not stop the other summaries', async () => {
    const g = createStormGuard(0 + 1)
    let ok = false
    g.admit('a', finding('1'), async () => true)
    g.admit('a', finding('2'), async () => {
      throw new Error('boom')
    })
    g.admit('b', finding('1'), async () => true)
    g.admit('b', finding('2'), async () => {
      ok = true
      return true
    })
    expect(await g.flush()).toBe(1)
    expect(ok).toBe(true)
  })
})

describe('createStormGuard outcomes', () => {
  test('each held-back finding is told whether its summary was delivered', async () => {
    const g = createStormGuard(1)
    const seen: string[] = []
    const report = (k: string) => (d: boolean) => seen.push(`${k}:${d}`)
    g.admit('a', finding('0'), async () => true)
    g.admit('a', finding('1'), async () => false, report('a1'))
    g.admit('a', finding('2'), async () => false, report('a2'))
    g.admit('b', finding('0'), async () => true)
    g.admit('b', finding('1'), async () => true, report('b1'))
    g.admit('c', finding('0'), async () => true)
    g.admit(
      'c',
      finding('1'),
      async () => {
        throw new Error('boom')
      },
      report('c1')
    )
    expect(await g.flush()).toBe(1)
    expect(seen.sort()).toEqual(['a1:false', 'a2:false', 'b1:true', 'c1:false'])
  })
})

describe('buildStormSummary', () => {
  test('names the count and the rule titles', () => {
    const { count, finding: f } = buildStormSummary([
      finding('Disk full'),
      finding('Lag'),
    ])
    expect(count).toBe(2)
    expect(f.text).toBe('+2 more alerts: Disk full, Lag — see dashboard')
    expect(f.effective).toBe('warning')
  })

  test('is critical when any capped alert is critical, singular for one', () => {
    const { finding: f } = buildStormSummary([
      finding('A'),
      finding('B', { effective: 'critical' }),
    ])
    expect(f.effective).toBe('critical')
    expect(buildStormSummary([finding('A')]).finding.ruleTitle).toBe(
      '+1 more alert'
    )
  })

  test('folds long lists and marks recoveries', () => {
    const many = Array.from({ length: 13 }, (_, i) => finding(`R${i}`))
    expect(buildStormSummary(many).finding.text).toContain(', and 3 more')
    const rec = buildStormSummary([finding('A', { isRecovery: true })]).finding
    expect(rec.isRecovery).toBe(true)
    expect(rec.text).toContain('A (resolved)')
  })

  test('uses a generic host label across hosts', () => {
    const { finding: f } = buildStormSummary([
      finding('A'),
      finding('B', { hostId: 2, hostLabel: 'ch-2' }),
    ])
    expect(f.hostLabel).toBe('multiple hosts')
  })
})

describe('critical alerts and secrets', () => {
  test('a critical alert is admitted past the cap and does not use a slot', () => {
    const g = createStormGuard(1)
    const send = async () => true
    expect(g.admit('a', finding('w1'), send)).toBe(true)
    expect(g.admit('a', finding('c1', { effective: 'critical' }), send)).toBe(
      true
    )
    expect(g.admit('a', finding('c2', { effective: 'critical' }), send)).toBe(
      true
    )
    expect(g.admit('a', finding('w2'), send)).toBe(false)
    expect(g.cappedCount).toBe(1)
  })

  test('a recovery from critical is still capped', () => {
    const g = createStormGuard(1)
    const send = async () => true
    g.admit('a', finding('w1'), send)
    expect(
      g.admit(
        'a',
        finding('r', { effective: 'critical', isRecovery: true }),
        send
      )
    ).toBe(false)
  })

  test('a throwing result callback does not stop the other findings or destinations', async () => {
    const g = createStormGuard(1)
    const seen: string[] = []
    g.admit('a', finding('0'), async () => true)
    g.admit(
      'a',
      finding('1'),
      async () => true,
      () => {
        throw new Error('cb')
      }
    )
    g.admit(
      'a',
      finding('2'),
      async () => true,
      () => seen.push('a2')
    )
    g.admit('b', finding('0'), async () => true)
    g.admit(
      'b',
      finding('1'),
      async () => true,
      () => seen.push('b1')
    )
    expect(await g.flush()).toBe(2)
    expect(seen.sort()).toEqual(['a2', 'b1'])
  })

  test('the fingerprint tells tokens apart and does not contain the token', () => {
    const a = secretFingerprint('app-token-aaaaaaaa')
    expect(a).not.toContain('app-token')
    expect(a).not.toBe(secretFingerprint('app-token-bbbbbbbb'))
    expect(a).toBe(secretFingerprint('app-token-aaaaaaaa'))
  })
})
