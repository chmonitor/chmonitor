import type { AlertDecisionKind } from '@/lib/health/alert-state-store'
import type { DispatchFindingParams } from '@/lib/health/sweep/dispatch/types'
import type { PeerDBAlertSnapshotReader } from './alert-collector'
import type { PeerDBAuditFn } from './alert-cycle'

import {
  PEERDB_ALERT_HOST_ID,
  PEERDB_API_HEALTH_RULE_ID,
  PEERDB_COVERAGE_PARTIAL_DECISION,
  peerDBRuleIdForFlow,
  peerDBRuleIdForPeerSlot,
  runPeerDBAlertCycle,
} from './alert-cycle'
import { PEERDB_ALERT_RULE_IDS } from './alert-rule-ids'
import { fingerprintLogMessage } from './log-fingerprint'
import {
  PEERDB_LOG_PATTERN_SPIKE_COUNT,
  peerDBLogPatternRuleId,
} from './log-pattern-alerts'
import { PeerDBError } from './peerdb-config'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { alertStateStore, evaluateAlert } from '@/lib/health/alert-state-store'
import {
  getServerAlertCooldownConfig,
  getServerHysteresisConfig,
  resolvePerRuleOverride,
} from '@/lib/health/server-alert-config'

function readerFor(
  mirrors: Array<{
    name: string
    status?: string | null
    errorMessage?: string | null
    lagSec?: number | null
    errorCount?: number
    errorSource?: 'log-api' | 'unavailable'
  }>
): PeerDBAlertSnapshotReader {
  return {
    listMirrors: async () => mirrors.map((m) => ({ name: m.name })),
    mirrorStatus: async (name) => {
      const m = mirrors.find((x) => x.name === name)
      if (!m) return null
      return {
        currentFlowState: m.status ?? 'STATUS_RUNNING',
        ...(m.errorMessage ? { errorMessage: m.errorMessage } : {}),
        ...(m.lagSec !== undefined ? { lagSec: m.lagSec } : {}),
      }
    },
    mirrorErrorCount: async (name) => {
      const m = mirrors.find((x) => x.name === name)
      return {
        count: m?.errorCount ?? 0,
        source: m?.errorSource ?? 'log-api',
      }
    },
    peerSlots: async () => [],
    listSourcePeers: async () => [],
  }
}

interface Tape {
  order: string[]
  dispatches: DispatchFindingParams[]
  audits: Array<{ decisionKind: string; delivered: boolean }>
}

function tape(): Tape & {
  dispatch: (p: DispatchFindingParams) => Promise<void>
  audit: PeerDBAuditFn
} {
  const t: Tape = { order: [], dispatches: [], audits: [] }
  return {
    ...t,
    dispatch: async (p) => {
      t.order.push(`dispatch:${p.ruleId}`)
      t.dispatches.push(p)
    },
    audit: async (a) => {
      t.order.push(`audit:${a.decisionKind}`)
      t.audits.push({ decisionKind: a.decisionKind, delivered: a.delivered })
    },
  }
}

const RULE = (flow: string) => peerDBRuleIdForFlow(flow)
const KEY = (flow: string) => `${PEERDB_ALERT_HOST_ID}:${RULE(flow)}`

afterEach(() => {
  // The cycle peeks the shared singleton for recovery detection — never leak
  // seeded records between tests.
  for (const key of [...alertStateStore.entries()].map(([k]) => k)) {
    if (key.startsWith(`${PEERDB_ALERT_HOST_ID}:`)) alertStateStore.delete(key)
  }
})

describe('runPeerDBAlertCycle', () => {
  test('dry-run default audits the hold but never dispatches', async () => {
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: readerFor([{ name: 'cycle-dry', status: 'STATUS_FAILED' }]),
      dispatch: t.dispatch,
      audit: t.audit,
    })
    expect(res.findings).toHaveLength(1)
    expect(res.dispatched).toBe(0)
    expect(res.audited).toBe(1)
    expect(t.dispatches).toHaveLength(0)
    expect(t.audits[0]!.decisionKind).toBe('peerdb-hold:dry-run')
  })

  test('live run audits BEFORE dispatching (ordering enforced)', async () => {
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: readerFor([{ name: 'cycle-order', status: 'STATUS_FAILED' }]),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
    })
    expect(res.dispatched).toBe(1)
    expect(t.order).toEqual([
      'audit:peerdb-predelivery',
      `dispatch:${RULE('cycle-order')}`,
    ])
    const d = t.dispatches[0]!
    expect(d.hostId).toBe(PEERDB_ALERT_HOST_ID)
    expect(d.ruleType).toBe('peerdb')
    expect(d.severity).toBe('critical')
  })

  test('validation failure is held and audited, never dispatched', async () => {
    const t = tape()
    // A flow name that survives slugging but formats into an over-long title
    // is impractical; instead poison via errorMessage secret text.
    const res = await runPeerDBAlertCycle({
      reader: readerFor([
        {
          name: 'cycle-leak',
          status: 'STATUS_FAILED',
          errorMessage: 'failed with password=hunter2 inline',
        },
      ]),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
    })
    expect(res.dispatched).toBe(0)
    expect(t.dispatches).toHaveLength(0)
    expect(t.audits[0]!.decisionKind).toContain('validation-failed')
    expect(t.audits[0]!.decisionKind).toContain('possible-secret-leak')
  })

  test('ok with no prior record is skipped silently (no audit, no dispatch)', async () => {
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: readerFor([{ name: 'cycle-quiet', status: 'STATUS_RUNNING' }]),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
    })
    expect(res.findings).toHaveLength(0)
    expect(res.dispatched).toBe(0)
    expect(res.audited).toBe(0)
  })

  test('ok with a firing record dispatches a recovery', async () => {
    alertStateStore.set(KEY('cycle-recover'), {
      severity: 'critical',
      updatedAt: Date.now() - 1000,
      notifiedAt: Date.now() - 1000,
    })
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: readerFor([{ name: 'cycle-recover', status: 'STATUS_RUNNING' }]),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
    })
    expect(res.dispatched).toBe(1)
    expect(t.dispatches[0]!.severity).toBe('ok')
    expect(t.order[0]).toBe('audit:peerdb-predelivery')
  })

  test('unavailable error logs do not clear a persisted incident', async () => {
    alertStateStore.set(KEY('cycle-recover-errors'), {
      severity: 'critical',
      updatedAt: Date.now() - 1000,
      notifiedAt: Date.now() - 1000,
    })
    const t = tape()
    const res = await runPeerDBAlertCycle({
      // STATUS_SNAPSHOT is not in the FAIL/WARN state sets, so it classifies
      // `ok` — and because it is not STATUS_RUNNING the ERROR-log read IS
      // issued (#3677), so its `unavailable` is observable and the recovery
      // hold below applies.
      reader: readerFor([
        {
          name: 'cycle-recover-errors',
          status: 'STATUS_SNAPSHOT',
          errorSource: 'unavailable',
        },
      ]),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
    })

    expect(res.dispatched).toBe(0)
    expect(res.audited).toBe(1)
    expect(t.audits[0]!.decisionKind).toBe(
      'peerdb-hold:recovery-data-unavailable'
    )
    expect(alertStateStore.get(KEY('cycle-recover-errors'))?.severity).toBe(
      'critical'
    )
  })

  test('an unreadable status endpoint does not clear a persisted incident', async () => {
    alertStateStore.set(KEY('cycle-recover-status'), {
      severity: 'warning',
      updatedAt: Date.now() - 1000,
      notifiedAt: Date.now() - 1000,
    })
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: {
        listMirrors: async () => [
          { name: 'cycle-recover-status', status: 'STATUS_RUNNING' },
        ],
        mirrorStatus: async () => null,
        mirrorErrorCount: async () => ({ count: 0, source: 'log-api' }),
        peerSlots: async () => [],
        listSourcePeers: async () => [],
      },
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
    })

    expect(res.dispatched).toBe(0)
    expect(res.audited).toBe(1)
    expect(t.audits[0]!.decisionKind).toBe(
      'peerdb-hold:recovery-data-unavailable'
    )
    expect(alertStateStore.get(KEY('cycle-recover-status'))?.severity).toBe(
      'warning'
    )
  })

  test('warning maps to warning dispatch with reason-chosen thresholds', async () => {
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: readerFor([{ name: 'cycle-lag', lagSec: 600 }]),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
    })
    expect(res.dispatched).toBe(1)
    const d = t.dispatches[0]!
    expect(d.severity).toBe('warning')
    expect(d.value).toBe(600)
    expect(d.warnThreshold).toBe(300)
    expect(d.critThreshold).toBe(1800)
  })

  test('unavailable error count never blocks a status-fired alert', async () => {
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: readerFor([
        {
          name: 'cycle-ambig',
          status: 'STATUS_FAILED',
          errorSource: 'unavailable',
        },
      ]),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
    })
    expect(res.dispatched).toBe(1)
    expect(t.dispatches[0]!.label).toContain('error count unavailable')
  })

  // -------------------------------------------------------------------------
  // #3687 — coverage reaches the SWEEP OUTPUT and the AUDIT ROW
  //
  // An operator reads the sweep summary and the `alert_events` rows, not the
  // collector's return value, so the partial signal is asserted at those two
  // boundaries rather than inside the collector.
  // -------------------------------------------------------------------------

  test('a 72-mirror fleet reports complete coverage in the cycle result', async () => {
    const mirrors = Array.from({ length: 72 }, (_, i) => ({
      name: `cycle-fleet-${i}`,
      status: 'STATUS_RUNNING' as const,
    }))
    const res = await runPeerDBAlertCycle({
      reader: readerFor(mirrors),
      audit: async () => {},
      budgetMs: 10_000,
    })
    expect(res.mirrorsListed).toBe(72)
    expect(res.mirrorsChecked).toBe(72)
    expect(res.partial).toBe(false)
    expect(res.unchecked).toBe(0)
  })

  test('a mirror failing past 50 is classified and becomes a finding', async () => {
    // The bug this issue closes: a failure at position 60 previously produced
    // no signal at all, because the collector sliced the list to 50 and the
    // cycle sliced signals to 50 again.
    const mirrors = Array.from({ length: 72 }, (_, i) => ({
      name: `cycle-deep-${i}`,
      status:
        i === 60 ? ('STATUS_FAILED' as const) : ('STATUS_RUNNING' as const),
    }))
    const res = await runPeerDBAlertCycle({
      reader: readerFor(mirrors),
      audit: async () => {},
      budgetMs: 10_000,
    })
    expect(res.findings).toHaveLength(1)
    expect(res.findings[0]!.checkId).toBe(RULE('cycle-deep-60'))
    expect(res.findings[0]!.severity).toBe('critical')
  })

  test('a guarded run reaches the sweep output as partial + unchecked', async () => {
    const mirrors = Array.from({ length: 72 }, (_, i) => ({
      name: `cycle-guard-${i}`,
      status: 'STATUS_RUNNING' as const,
    }))
    const res = await runPeerDBAlertCycle({
      reader: readerFor(mirrors),
      audit: async () => {},
      maxMirrors: 50,
      budgetMs: 10_000,
    })
    expect(res.mirrorsListed).toBe(72)
    expect(res.mirrorsChecked).toBe(50)
    expect(res.partial).toBe(true)
    expect(res.unchecked).toBe(22)
  })

  test('a budget-truncated run reports partial at the sweep boundary', async () => {
    // No guard, tight budget, slow reads: the budget is the only bound left,
    // so this is the shape a huge fleet lands in.
    const names = Array.from({ length: 120 }, (_, i) => ({
      name: `cycle-slow-${i}`,
    }))
    const res = await runPeerDBAlertCycle({
      reader: {
        listMirrors: async () => names,
        mirrorStatus: async () => {
          await new Promise((r) => setTimeout(r, 40))
          return { currentFlowState: 'STATUS_RUNNING' }
        },
        mirrorErrorCount: async () => ({
          count: 0,
          source: 'log-api' as const,
        }),
        peerSlots: async () => [],
        listSourcePeers: async () => [],
      },
      audit: async () => {},
      concurrency: 2,
      budgetMs: 150,
    })
    expect(res.mirrorsListed).toBe(120)
    expect(res.mirrorsChecked).toBeLessThan(120)
    expect(res.partial).toBe(true)
    expect(res.unchecked).toBe(120 - res.mirrorsChecked)
  })

  test('a partial run writes an audit row saying so, before any mirror is evaluated', async () => {
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: readerFor(
        Array.from({ length: 72 }, (_, i) => ({
          name: `cycle-audit-${i}`,
          status: 'STATUS_RUNNING' as const,
        }))
      ),
      audit: t.audit,
      maxMirrors: 50,
      budgetMs: 10_000,
    })
    const coverageRow = t.audits.find(
      (a) => a.decisionKind === PEERDB_COVERAGE_PARTIAL_DECISION
    )
    expect(coverageRow).toBeDefined()
    expect(coverageRow!.delivered).toBe(false)
    expect(res.audited).toBe(1)
    // Fleet-level, not attributed to one mirror.
    expect(t.audits).toHaveLength(1)
  })

  test('a complete run writes no coverage audit row', async () => {
    const t = tape()
    await runPeerDBAlertCycle({
      reader: readerFor([{ name: 'cycle-complete', status: 'STATUS_RUNNING' }]),
      audit: t.audit,
      budgetMs: 10_000,
    })
    expect(
      t.audits.some((a) => a.decisionKind === PEERDB_COVERAGE_PARTIAL_DECISION)
    ).toBe(false)
  })

  test('the coverage audit row names the counts and the shortfall', async () => {
    const rows: Array<{ error?: string; value?: number | null }> = []
    await runPeerDBAlertCycle({
      reader: readerFor(
        Array.from({ length: 72 }, (_, i) => ({
          name: `cycle-row-${i}`,
          status: 'STATUS_RUNNING' as const,
        }))
      ),
      audit: async (a) => {
        rows.push({ error: a.error, value: a.value })
      },
      maxMirrors: 50,
      budgetMs: 10_000,
    })
    expect(rows).toHaveLength(1)
    expect(rows[0]!.error).toContain('50 of 72 mirrors checked')
    expect(rows[0]!.error).toContain('22 unchecked')
    expect(rows[0]!.value).toBe(22)
  })

  test('a partial run still evaluates every mirror it did read', async () => {
    // Truncation must not become "skip the whole tick": the readable mirrors
    // are still classified, and the coverage row records what was missed.
    const mirrors = Array.from({ length: 60 }, (_, i) => ({
      name: `cycle-still-${i}`,
      status:
        i === 3 ? ('STATUS_FAILED' as const) : ('STATUS_RUNNING' as const),
    }))
    const res = await runPeerDBAlertCycle({
      reader: readerFor(mirrors),
      audit: async () => {},
      maxMirrors: 50,
      budgetMs: 10_000,
    })
    expect(res.findings).toHaveLength(1)
    expect(res.findings[0]!.checkId).toBe(RULE('cycle-still-3'))
    expect(res.partial).toBe(true)
  })

  test('an exploding reader degrades to counters, never throws', async () => {
    const exploding: PeerDBAlertSnapshotReader = {
      listMirrors: async () => {
        throw new Error('down')
      },
      mirrorStatus: async () => null,
      mirrorErrorCount: async () => ({ count: 0, source: 'unavailable' }),
      peerSlots: async () => [],
      listSourcePeers: async () => [],
    }
    const res = await runPeerDBAlertCycle({
      reader: exploding,
      audit: async () => {},
    })
    // A failed list call is an outage finding now, never a silent skip (#3675).
    expect(res.skipped).toBe(false)
    expect(res.findings.map((f) => f.checkId)).toEqual([
      PEERDB_API_HEALTH_RULE_ID,
    ])
    expect(res.dispatched).toBe(0)
  })
})

// #3675: PeerDB unreachable / auth failed must fire an alert and recover, not
// read as an empty fleet. One fleet-level key so an outage is one incident.
describe('runPeerDBAlertCycle — PeerDB API health', () => {
  const API_KEY = `${PEERDB_ALERT_HOST_ID}:${PEERDB_API_HEALTH_RULE_ID}`

  function failingReader(err: unknown): PeerDBAlertSnapshotReader {
    return {
      ...readerFor([]),
      listMirrors: async () => {
        throw err
      },
    }
  }

  test('auth failure fires one critical fleet finding, audited before dispatch', async () => {
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: failingReader(new PeerDBError('401', 401, 'auth')),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
    })
    expect(res.skipped).toBe(false)
    expect(res.findings).toHaveLength(1)
    expect(res.findings[0]).toMatchObject({
      hostName: 'peerdb',
      checkId: PEERDB_API_HEALTH_RULE_ID,
      severity: 'critical',
      title: 'PeerDB API auth failed',
    })
    expect(t.order).toEqual([
      'audit:peerdb-predelivery',
      `dispatch:${PEERDB_API_HEALTH_RULE_ID}`,
    ])
    expect(t.dispatches[0]).toMatchObject({
      hostId: PEERDB_ALERT_HOST_ID,
      hostName: 'peerdb',
      ruleId: PEERDB_API_HEALTH_RULE_ID,
      severity: 'critical',
    })
  })

  test('unreachable is labelled unreachable', async () => {
    const res = await runPeerDBAlertCycle({
      reader: failingReader(
        new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } })
      ),
      audit: async () => {},
    })
    expect(res.findings[0]!.title).toBe('PeerDB API unreachable')
    expect(res.findings[0]!.label).toContain('dns')
  })

  test('recovers when the list call answers again, even with zero mirrors', async () => {
    alertStateStore.set(API_KEY, {
      severity: 'critical',
      updatedAt: Date.now() - 1000,
      notifiedAt: Date.now() - 1000,
    })
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: readerFor([]),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
    })
    expect(res.findings).toHaveLength(0)
    expect(t.order).toEqual([
      'audit:peerdb-predelivery',
      `dispatch:${PEERDB_API_HEALTH_RULE_ID}`,
    ])
    expect(t.dispatches[0]).toMatchObject({
      ruleId: PEERDB_API_HEALTH_RULE_ID,
      severity: 'ok',
    })
  })

  test('a healthy API with no prior incident sends nothing', async () => {
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: readerFor([{ name: 'api-ok', status: 'STATUS_RUNNING' }]),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
    })
    expect(
      t.dispatches.some((d) => d.ruleId === PEERDB_API_HEALTH_RULE_ID)
    ).toBe(false)
    expect(res.findings).toHaveLength(0)
  })

  test('dry-run audits the failure but never dispatches', async () => {
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: failingReader(new PeerDBError('500', 500, 'upstream')),
      dispatch: t.dispatch,
      audit: t.audit,
    })
    expect(res.findings).toHaveLength(1)
    expect(res.dispatched).toBe(0)
    expect(t.order).toEqual(['audit:peerdb-hold:dry-run'])
  })
})

describe('runPeerDBAlertCycle — log patterns (#3700)', () => {
  const MSG = (i: number) =>
    `connection to 10.0.0.${i}:5432 refused after ${i + 1} retries`
  const PATTERN_RULE = peerDBLogPatternRuleId(fingerprintLogMessage(MSG(0)))
  const PATTERN_KEY = `${PEERDB_ALERT_HOST_ID}:${PATTERN_RULE}`

  /** Failing mirrors whose ERROR-log reads return `perMirror` messages. */
  function patternReader(
    names: string[],
    perMirror = 1,
    source: 'log-api' | 'unavailable' = 'log-api'
  ): PeerDBAlertSnapshotReader {
    return {
      ...readerFor(names.map((name) => ({ name, status: 'STATUS_FAILED' }))),
      mirrorErrorCount: async (name) => {
        const i = names.indexOf(name)
        const messages = Array.from({ length: perMirror }, () => MSG(i))
        return { count: messages.length, source, messages }
      },
    }
  }

  /** Dispatch that commits state like the real `dispatchFinding`. */
  function committingTape() {
    const t = tape()
    return {
      ...t,
      dispatch: async (p: DispatchFindingParams) => {
        await t.dispatch(p)
        evaluateAlert(alertStateStore, {
          hostId: p.hostId,
          ruleId: p.ruleId,
          severity: p.severity,
        }).commit()
      },
    }
  }
  const patternDispatches = (t: Tape) =>
    t.dispatches.filter((d) => d.ruleId.startsWith('peerdb-log-pattern:'))
  const live = (
    reader: PeerDBAlertSnapshotReader,
    t: ReturnType<typeof committingTape>
  ) =>
    runPeerDBAlertCycle({
      reader,
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
    })

  test('40 mirrors with the same pattern yield exactly one pattern finding', async () => {
    const t = committingTape()
    const names = Array.from({ length: 40 }, (_, i) => `pat_${i}`)
    const res = await live(patternReader(names), t)
    const findings = res.findings.filter((f) => f.checkId === PATTERN_RULE)
    expect(findings).toHaveLength(1)
    expect(findings[0]!.value).toBe(40)
    expect(findings[0]!.label).toContain('across 40 mirrors')
    const pd = patternDispatches(t)
    expect(pd).toHaveLength(1)
    expect(pd[0]!.severity).toBe('warning')
    // Audit-before-delivery holds for the pattern too.
    const i = t.order.indexOf(`dispatch:${PATTERN_RULE}`)
    expect(t.order[i - 1]).toBe('audit:peerdb-predelivery')
  })

  test('a new pattern fires once, then not again while it persists', async () => {
    const t = committingTape()
    for (let tick = 0; tick < 3; tick++) {
      await live(patternReader(['once_a', 'once_b']), t)
    }
    expect(patternDispatches(t)).toHaveLength(1)
    expect(alertStateStore.get(PATTERN_KEY)?.severity).toBe('warning')
  })

  test('spike boundary: threshold - 1 stays quiet, threshold escalates to critical', async () => {
    const t = committingTape()
    await live(patternReader(['spike_a'], 1), t)
    await live(
      patternReader(['spike_a'], PEERDB_LOG_PATTERN_SPIKE_COUNT - 1),
      t
    )
    expect(patternDispatches(t).map((d) => d.severity)).toEqual(['warning'])
    await live(patternReader(['spike_a'], PEERDB_LOG_PATTERN_SPIKE_COUNT), t)
    expect(patternDispatches(t).map((d) => d.severity)).toEqual([
      'warning',
      'critical',
    ])
  })

  test('recovers when the pattern disappears on a complete read', async () => {
    const t = committingTape()
    await live(patternReader(['rec_a']), t)
    await live(patternReader(['rec_a'], 0), t)
    expect(patternDispatches(t).map((d) => d.severity)).toEqual([
      'warning',
      'ok',
    ])
    expect(alertStateStore.get(PATTERN_KEY)).toBeUndefined()
  })

  test('an unavailable log read holds the pattern recovery', async () => {
    const t = committingTape()
    await live(patternReader(['hold_a']), t)
    await live(patternReader(['hold_a'], 0, 'unavailable'), t)
    expect(patternDispatches(t)).toHaveLength(1)
    expect(t.audits.map((a) => a.decisionKind)).toContain(
      'peerdb-hold:recovery-data-unavailable'
    )
    expect(alertStateStore.get(PATTERN_KEY)?.severity).toBe('warning')
  })

  test('dry-run audits the pattern but never dispatches it', async () => {
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: patternReader(['dry_a']),
      dispatch: t.dispatch,
      audit: t.audit,
    })
    expect(res.findings.some((f) => f.checkId === PATTERN_RULE)).toBe(true)
    expect(t.dispatches).toHaveLength(0)
  })
})

describe('runPeerDBAlertCycle — per-mirror rules (#3699)', () => {
  const FLEET_RULE = {
    id: 'fleet-lag',
    check: 'lag' as const,
    matchKind: 'glob' as const,
    match: 'qrep_sg_fleetreporting1_*',
    warning: 3600,
    critical: 14400,
    severity: 'critical' as const,
    enabled: true,
    muteUntil: null,
  }
  // 10 minutes of lag: above the 300s default warning, below the rule's 3600s.
  const mirrors = [
    { name: 'qrep_sg_fleetreporting1_orders', lagSec: 600 },
    { name: 'pg_to_ch_rules', lagSec: 600 },
  ]

  test('a rule raises thresholds only for the mirrors it matches', async () => {
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: readerFor(mirrors),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
      rules: [FLEET_RULE],
    })
    expect(res.findings.map((f) => f.checkId)).toEqual([RULE('pg_to_ch_rules')])
    expect(t.dispatches.map((d) => d.ruleId)).toEqual([RULE('pg_to_ch_rules')])
  })

  test('no rules = defaults: both mirrors fire, dedup keys unchanged', async () => {
    const t = tape()
    const res = await runPeerDBAlertCycle({
      reader: readerFor(mirrors),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
      rules: [],
    })
    const expected = [
      RULE('pg_to_ch_rules'),
      RULE('qrep_sg_fleetreporting1_orders'),
    ].sort()
    expect(res.findings.map((f) => f.checkId).sort()).toEqual(expected)
    expect(t.dispatches.map((d) => d.ruleId).sort()).toEqual(expected)
  })

  test('a muted mirror is still reported and audited, never dispatched', async () => {
    const t = tape()
    const now = Date.now()
    const res = await runPeerDBAlertCycle({
      reader: readerFor([
        { name: 'qrep_sg_fleetreporting1_orders', status: 'STATUS_FAILED' },
        { name: 'pg_to_ch_muted', status: 'STATUS_FAILED' },
      ]),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
      now,
      rules: [{ ...FLEET_RULE, muteUntil: now + 60_000 }],
    })
    expect(res.findings).toHaveLength(2)
    expect(t.dispatches.map((d) => d.ruleId)).toEqual([RULE('pg_to_ch_muted')])
    expect(t.audits.map((a) => a.decisionKind)).toContain('peerdb-hold:muted')
  })

  test('a warning-only rule never sends critical and never leaks Infinity', async () => {
    const t = tape()
    await runPeerDBAlertCycle({
      reader: readerFor([
        { name: 'qrep_sg_fleetreporting1_x', lagSec: 99_999 },
      ]),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
      rules: [{ ...FLEET_RULE, severity: 'warning' }],
    })
    expect(t.dispatches).toHaveLength(1)
    expect(t.dispatches[0]!.severity).toBe('warning')
    expect(t.dispatches[0]!.critThreshold).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// #4029 — PeerDB API health: the breach streak must reset on a success, the
// per-rule hysteresis/cooldown must apply to the dispatched PeerDB ids, and
// the severity must escalate by duration instead of paging on the first blip.
//
// The dispatcher below mirrors the real `dispatchFinding`: resolve the
// per-rule settings by the DISPATCHED id (with the static-base fallback an
// env var can actually name), then run `evaluateAlert` and commit. That is
// what makes the sequence below a real end-to-end sweep, not a unit test of
// one guard.
// ---------------------------------------------------------------------------
describe('runPeerDBAlertCycle — API health hysteresis + escalation (#4029)', () => {
  const API_KEY = `${PEERDB_ALERT_HOST_ID}:${PEERDB_API_HEALTH_RULE_ID}`
  const MINUTE = 60_000
  const T0 = Date.parse('2026-10-01T00:00:00Z')

  const ENV_KEYS = [
    'HEALTH_HYSTERESIS_BREACHES',
    'HEALTH_HYSTERESIS_CLEARS',
    'HEALTH_HYSTERESIS_PEERDB_API_HEALTH_BREACHES',
    'HEALTH_HYSTERESIS_PEERDB_MIRROR_HEALTH_BREACHES',
    'HEALTH_HYSTERESIS_PEERDB_API_HEALTH_CLEARS',
    'HEALTH_HYSTERESIS_PEERDB_MIRROR_HEALTH_CLEARS',
    'HEALTH_ALERT_COOLDOWN_PEERDB_API_HEALTH_MINUTES',
    'HEALTH_PEERDB_API_CRITICAL_AFTER_MINUTES',
  ] as const
  const savedEnv: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) delete process.env[key]
      else process.env[key] = savedEnv[key]
    }
  })

  interface DedupTape extends Tape {
    /** Kinds of transitions the real dispatcher would have DELIVERED. */
    notified: string[]
    now: number
    dispatch: (p: DispatchFindingParams) => Promise<void>
    audit: PeerDBAuditFn
  }

  function dedupTape(): DedupTape {
    const t = tape()
    const notified: string[] = []
    const state: DedupTape = {
      ...t,
      notified,
      now: T0,
      audit: t.audit,
      dispatch: async (p) => {
        await t.dispatch(p)
        // Env is read per dispatch, exactly like `resolveSweepContext` does
        // once per tick — so a test that changes it between ticks is honoured.
        const hysteresis = getServerHysteresisConfig(PEERDB_ALERT_RULE_IDS)
        const cooldown = getServerAlertCooldownConfig(PEERDB_ALERT_RULE_IDS)
        const ruleHysteresis = resolvePerRuleOverride(
          hysteresis.byRule,
          p.ruleId,
          hysteresis.defaults
        )
        const { decision, commit } = evaluateAlert(alertStateStore, {
          hostId: p.hostId,
          ruleId: p.ruleId,
          severity: p.severity,
          cooldownMs: resolvePerRuleOverride(
            cooldown.byRule,
            p.ruleId,
            cooldown.defaultMs
          ),
          minConsecutiveBreaches: ruleHysteresis.minConsecutiveBreaches,
          minConsecutiveClears: ruleHysteresis.minConsecutiveClears,
          now: state.now,
        })
        if (decision.notify) notified.push(decision.kind)
        commit()
      },
    }
    return state
  }

  const tick = async (
    t: DedupTape,
    reader: PeerDBAlertSnapshotReader,
    now: number
  ): Promise<void> => {
    t.now = now
    await runPeerDBAlertCycle({
      reader,
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
      now,
    })
  }

  const failingReader = (): PeerDBAlertSnapshotReader => ({
    ...readerFor([]),
    listMirrors: async () => {
      throw new PeerDBError('502', 502, 'network')
    },
  })

  const healthyReader = (
    ...mirrors: Array<{ name: string; status?: string | null }>
  ): PeerDBAlertSnapshotReader => readerFor(mirrors)

  test('BREACHES=3: fail, succeed, fail, fail never fires — only three CONSECUTIVE failures do', async () => {
    process.env.HEALTH_HYSTERESIS_PEERDB_API_HEALTH_BREACHES = '3'
    process.env.HEALTH_HYSTERESIS_CLEARS = '1'
    const t = dedupTape()

    await tick(t, failingReader(), T0)
    expect(alertStateStore.get(API_KEY)?.pendingCount).toBe(1)
    await tick(t, failingReader(), T0 + 5 * MINUTE)
    expect(alertStateStore.get(API_KEY)?.pendingCount).toBe(2)
    expect(t.notified).toHaveLength(0)

    // One successful sweep resets the streak. Before #4029 the `ok` was never
    // dispatched, so this record survived with pendingCount intact.
    await tick(t, healthyReader({ name: 'streak_api' }), T0 + 10 * MINUTE)
    expect(alertStateStore.get(API_KEY)).toBeUndefined()
    expect(t.notified).toHaveLength(0)

    await tick(t, failingReader(), T0 + 15 * MINUTE)
    expect(alertStateStore.get(API_KEY)?.pendingCount).toBe(1)
    await tick(t, failingReader(), T0 + 20 * MINUTE)
    expect(alertStateStore.get(API_KEY)?.pendingCount).toBe(2)
    // Two isolated timeouts plus this one are NOT three in a row.
    expect(t.notified).toHaveLength(0)

    await tick(t, failingReader(), T0 + 25 * MINUTE)
    expect(t.notified).toEqual(['new'])
  })

  test('the same streak reset applies to a per-mirror rule', async () => {
    process.env.HEALTH_HYSTERESIS_PEERDB_MIRROR_HEALTH_BREACHES = '3'
    process.env.HEALTH_HYSTERESIS_CLEARS = '1'
    const flow = 'streak-mirror'
    const key = KEY(flow)
    let status = 'STATUS_FAILED'
    const reader: PeerDBAlertSnapshotReader = {
      listMirrors: async () => [{ name: flow }],
      mirrorStatus: async () => ({ currentFlowState: status }),
      mirrorErrorCount: async () => ({ count: 0, source: 'log-api' }),
      peerSlots: async () => [],
      listSourcePeers: async () => [],
    }
    const t = dedupTape()

    await tick(t, reader, T0)
    expect(alertStateStore.get(key)?.pendingCount).toBe(1)
    await tick(t, reader, T0 + 5 * MINUTE)
    expect(alertStateStore.get(key)?.pendingCount).toBe(2)

    status = 'STATUS_RUNNING'
    await tick(t, reader, T0 + 10 * MINUTE)
    expect(alertStateStore.get(key)).toBeUndefined()

    status = 'STATUS_FAILED'
    await tick(t, reader, T0 + 15 * MINUTE)
    await tick(t, reader, T0 + 20 * MINUTE)
    expect(alertStateStore.get(key)?.pendingCount).toBe(2)
    expect(t.notified).toHaveLength(0)
  })

  test('HEALTH_HYSTERESIS_PEERDB_API_HEALTH_BREACHES is honoured (per-rule, not global)', async () => {
    // Global default stays 1: without the per-rule var the very first failure
    // fires. This is the defect from the issue — the per-rule var did nothing.
    process.env.HEALTH_HYSTERESIS_PEERDB_API_HEALTH_BREACHES = '3'
    const t = dedupTape()
    await tick(t, failingReader(), T0)
    await tick(t, failingReader(), T0 + 5 * MINUTE)
    expect(t.notified).toHaveLength(0)
    expect(
      getServerHysteresisConfig(['disk-usage']).defaults.minConsecutiveBreaches
    ).toBe(1)
  })

  test('HEALTH_ALERT_COOLDOWN_PEERDB_API_HEALTH_MINUTES=0 silences the reminder a global cooldown would send', async () => {
    const control = dedupTape()
    await tick(control, failingReader(), T0)
    await tick(control, failingReader(), T0 + 61 * MINUTE)
    expect(control.notified).toEqual(['new', 'reminder'])

    alertStateStore.delete(API_KEY)
    process.env.HEALTH_ALERT_COOLDOWN_PEERDB_API_HEALTH_MINUTES = '0'
    const t = dedupTape()
    await tick(t, failingReader(), T0)
    await tick(t, failingReader(), T0 + 61 * MINUTE)
    expect(t.notified).toEqual(['new'])
  })

  test('critical is immediate by default — the escalation knob is opt-in', async () => {
    const t = dedupTape()
    await tick(t, failingReader(), T0)
    expect(t.dispatches[0]).toMatchObject({ severity: 'critical' })
    expect(t.notified).toEqual(['new'])
  })

  test('HEALTH_PEERDB_API_CRITICAL_AFTER_MINUTES escalates warning → critical on a long outage', async () => {
    process.env.HEALTH_PEERDB_API_CRITICAL_AFTER_MINUTES = '15'
    const t = dedupTape()

    await tick(t, failingReader(), T0)
    expect(t.dispatches[0]).toMatchObject({ severity: 'warning' })
    expect(t.notified).toEqual(['new'])

    // Still inside the window at 14 minutes.
    await tick(t, failingReader(), T0 + 14 * MINUTE)
    expect(t.dispatches[1]).toMatchObject({ severity: 'warning' })
    expect(t.notified).toEqual(['new'])

    // A real outage that lasts past the threshold still pages.
    await tick(t, failingReader(), T0 + 15 * MINUTE)
    expect(t.dispatches[2]).toMatchObject({ severity: 'critical' })
    expect(t.notified).toEqual(['new', 'escalated'])
  })

  test('a transient blip under the escalation knob only warns, then clears itself', async () => {
    process.env.HEALTH_PEERDB_API_CRITICAL_AFTER_MINUTES = '15'
    process.env.HEALTH_HYSTERESIS_CLEARS = '1'
    const t = dedupTape()
    await tick(t, failingReader(), T0)
    await tick(t, healthyReader({ name: 'blip_api' }), T0 + 5 * MINUTE)
    // A 10s timeout that recovers on the next sweep is a warning and a
    // resolve — never the critical page the issue reported.
    expect(t.dispatches.map((d) => d.severity)).toEqual(['warning', 'ok'])
    expect(t.notified).toEqual(['new', 'recovery'])
    expect(alertStateStore.get(API_KEY)).toBeUndefined()
  })

  test('a warning that never fired never gets a resolve', async () => {
    // Hysteresis holds the warning: nothing was ever delivered, so the
    // recovery must not claim one.
    process.env.HEALTH_PEERDB_API_CRITICAL_AFTER_MINUTES = '15'
    process.env.HEALTH_HYSTERESIS_PEERDB_API_HEALTH_BREACHES = '2'
    process.env.HEALTH_HYSTERESIS_CLEARS = '1'
    const t = dedupTape()
    await tick(t, failingReader(), T0)
    expect(t.dispatches.map((d) => d.severity)).toEqual(['warning'])
    expect(t.notified).toEqual([])
    await tick(t, healthyReader({ name: 'never_fired' }), T0 + 5 * MINUTE)
    expect(t.dispatches.map((d) => d.severity)).toEqual(['warning', 'ok'])
    expect(t.notified).toEqual([])
    expect(alertStateStore.get(API_KEY)).toBeUndefined()
  })

  test('a warning that DID fire recovers with a resolve', async () => {
    process.env.HEALTH_PEERDB_API_CRITICAL_AFTER_MINUTES = '15'
    process.env.HEALTH_HYSTERESIS_CLEARS = '1'
    const t = dedupTape()
    await tick(t, failingReader(), T0)
    expect(t.notified).toEqual(['new'])
    await tick(t, healthyReader({ name: 'did_fire' }), T0 + 5 * MINUTE)
    expect(t.notified).toEqual(['new', 'recovery'])
  })
})

// ---------------------------------------------------------------------------
// #4033 — log patterns: the breach streak must reset on a successful sweep,
// same defect class as #4029. Before the fix the recovery pass filtered held
// records out (`rec.severity !== 'ok'`), so a `pendingCount` in flight survived
// every clean tick and the count meant failures since the process started
// rather than CONSECUTIVE ones.
//
// The dispatcher mirrors the real `dispatchFinding`: resolve the per-rule
// settings by the DISPATCHED id (an env var cannot carry the fingerprint hash,
// so the static base `peerdb-log-pattern` wins — `perRuleEnvBaseId`), then
// evaluate and commit. Same shape as the #4029 API-health tests below, so
// this sequence is a real end-to-end sweep.
// ---------------------------------------------------------------------------
describe('runPeerDBAlertCycle — log-pattern streak reset (#4033)', () => {
  const MINUTE = 60_000
  const T0 = Date.parse('2026-10-02T00:00:00Z')
  const MSG = 'connection to 10.0.0.7:5432 refused after 3 retries'
  const PATTERN_RULE = peerDBLogPatternRuleId(fingerprintLogMessage(MSG))
  const PATTERN_KEY = `${PEERDB_ALERT_HOST_ID}:${PATTERN_RULE}`
  const FLOW = 'streak_pat'

  const ENV_KEYS = [
    'HEALTH_HYSTERESIS_PEERDB_LOG_PATTERN_BREACHES',
    'HEALTH_HYSTERESIS_CLEARS',
  ] as const
  const savedEnv: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) delete process.env[key]
      else process.env[key] = savedEnv[key]
    }
  })

  /**
   * A tick in which the pattern IS present (`perMirror: 1`) and a successful
   * sweep in which it is not (`perMirror: 0`, complete log read).
   */
  function streakReader(perMirror: number): PeerDBAlertSnapshotReader {
    return {
      ...readerFor([{ name: FLOW, status: 'STATUS_FAILED' }]),
      mirrorErrorCount: async () => ({
        count: perMirror,
        source: 'log-api',
        messages: Array.from({ length: perMirror }, () => MSG),
      }),
    }
  }

  interface Delivery {
    ruleId: string
    kind: AlertDecisionKind
  }

  interface StreakTape extends Tape {
    /** Every transition the real dispatcher would have DELIVERED. */
    delivered: Delivery[]
    now: number
    dispatch: (p: DispatchFindingParams) => Promise<void>
    audit: PeerDBAuditFn
  }

  function streakTape(): StreakTape {
    const t = tape()
    const delivered: Delivery[] = []
    const state: StreakTape = {
      ...t,
      delivered,
      now: T0,
      audit: t.audit,
      dispatch: async (p) => {
        await t.dispatch(p)
        const hysteresis = getServerHysteresisConfig(PEERDB_ALERT_RULE_IDS)
        const cooldown = getServerAlertCooldownConfig(PEERDB_ALERT_RULE_IDS)
        const ruleHysteresis = resolvePerRuleOverride(
          hysteresis.byRule,
          p.ruleId,
          hysteresis.defaults
        )
        const { decision, commit } = evaluateAlert(alertStateStore, {
          hostId: p.hostId,
          ruleId: p.ruleId,
          severity: p.severity,
          cooldownMs: resolvePerRuleOverride(
            cooldown.byRule,
            p.ruleId,
            cooldown.defaultMs
          ),
          minConsecutiveBreaches: ruleHysteresis.minConsecutiveBreaches,
          minConsecutiveClears: ruleHysteresis.minConsecutiveClears,
          now: state.now,
        })
        if (decision.notify) {
          delivered.push({ ruleId: p.ruleId, kind: decision.kind })
        }
        commit()
      },
    }
    return state
  }

  const tick = async (
    t: StreakTape,
    perMirror: number,
    now: number
  ): Promise<void> => {
    t.now = now
    await runPeerDBAlertCycle({
      reader: streakReader(perMirror),
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
      now,
    })
  }

  /** Notifications for the pattern rule only — the mirror rule fires too. */
  const patternNotifications = (t: StreakTape) =>
    t.delivered.filter((d) => d.ruleId === PATTERN_RULE).map((d) => d.kind)
  const patternSeverities = (t: StreakTape) =>
    t.dispatches.filter((d) => d.ruleId === PATTERN_RULE).map((d) => d.severity)

  test('BREACHES=3: fail, succeed, fail, fail never fires — only three CONSECUTIVE failures do', async () => {
    process.env.HEALTH_HYSTERESIS_PEERDB_LOG_PATTERN_BREACHES = '3'
    process.env.HEALTH_HYSTERESIS_CLEARS = '1'
    const t = streakTape()

    await tick(t, 1, T0)
    expect(alertStateStore.get(PATTERN_KEY)?.pendingCount).toBe(1)
    await tick(t, 1, T0 + 5 * MINUTE)
    expect(alertStateStore.get(PATTERN_KEY)?.pendingCount).toBe(2)
    expect(patternNotifications(t)).toHaveLength(0)

    // One successful sweep resets the streak. Before #4033 the held record was
    // filtered out of the recovery pass, so nothing dispatched `ok` and this
    // record survived with pendingCount 2 intact.
    await tick(t, 0, T0 + 10 * MINUTE)
    expect(alertStateStore.get(PATTERN_KEY)).toBeUndefined()
    expect(patternSeverities(t)).toEqual(['warning', 'warning', 'ok'])
    expect(patternNotifications(t)).toHaveLength(0)

    await tick(t, 1, T0 + 15 * MINUTE)
    expect(alertStateStore.get(PATTERN_KEY)?.pendingCount).toBe(1)
    await tick(t, 1, T0 + 20 * MINUTE)
    expect(alertStateStore.get(PATTERN_KEY)?.pendingCount).toBe(2)
    // Two isolated errors plus this one are NOT three in a row.
    expect(patternNotifications(t)).toHaveLength(0)

    await tick(t, 1, T0 + 25 * MINUTE)
    expect(patternNotifications(t)).toEqual(['new'])
    expect(alertStateStore.get(PATTERN_KEY)?.severity).toBe('warning')
  })

  test('a held warning that never fired clears silently — no resolve claimed', async () => {
    process.env.HEALTH_HYSTERESIS_PEERDB_LOG_PATTERN_BREACHES = '2'
    process.env.HEALTH_HYSTERESIS_CLEARS = '1'
    const t = streakTape()

    await tick(t, 1, T0)
    expect(patternSeverities(t)).toEqual(['warning'])
    expect(patternNotifications(t)).toEqual([])

    await tick(t, 0, T0 + 5 * MINUTE)
    // `decideNotification` case (A): ok→ok clears the record without notifying,
    // because nothing was ever delivered.
    expect(patternSeverities(t)).toEqual(['warning', 'ok'])
    expect(patternNotifications(t)).toEqual([])
    expect(alertStateStore.get(PATTERN_KEY)).toBeUndefined()
  })

  test('a pattern that DID fire recovers with a resolve', async () => {
    process.env.HEALTH_HYSTERESIS_CLEARS = '1'
    const t = streakTape()

    await tick(t, 1, T0)
    expect(patternNotifications(t)).toEqual(['new'])
    await tick(t, 0, T0 + 5 * MINUTE)
    expect(patternSeverities(t)).toEqual(['warning', 'ok'])
    expect(patternNotifications(t)).toEqual(['new', 'recovery'])
    expect(alertStateStore.get(PATTERN_KEY)).toBeUndefined()
  })

  test('an incomplete log read still holds the streak reset', async () => {
    process.env.HEALTH_HYSTERESIS_PEERDB_LOG_PATTERN_BREACHES = '3'
    process.env.HEALTH_HYSTERESIS_CLEARS = '1'
    const t = streakTape()

    await tick(t, 1, T0)
    expect(alertStateStore.get(PATTERN_KEY)?.pendingCount).toBe(1)
    // Pattern absent, but the log read came back `unavailable`: absence is not
    // evidence of recovery, so the streak must survive this tick too.
    t.now = T0 + 5 * MINUTE
    await runPeerDBAlertCycle({
      reader: {
        ...streakReader(0),
        mirrorErrorCount: async () => ({ count: 0, source: 'unavailable' }),
      },
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
      now: T0 + 5 * MINUTE,
    })
    expect(patternSeverities(t)).toEqual(['warning'])
    expect(t.audits.map((a) => a.decisionKind)).toContain(
      'peerdb-hold:recovery-data-unavailable'
    )
    expect(alertStateStore.get(PATTERN_KEY)?.pendingCount).toBe(1)
  })
})

// ---------------------------------------------------------------------------
// #4444 / #4445: grouped new patterns, spike count and log level settings.
// ---------------------------------------------------------------------------
describe('runPeerDBAlertCycle — grouped log patterns (#4444)', () => {
  const MESSAGES = {
    disk: 'disk full on volume',
    slot: 'replication slot dropped',
    auth: 'authentication failed for role',
  } as const
  const ruleOf = (m: string) => peerDBLogPatternRuleId(fingerprintLogMessage(m))
  const stateKey = (m: string) => `${PEERDB_ALERT_HOST_ID}:${ruleOf(m)}`

  /** One failing mirror per message, each repeated `repeat` times. */
  function readerOf(
    messages: string[],
    repeat = 1,
    source: 'log-api' | 'unavailable' = 'log-api'
  ): PeerDBAlertSnapshotReader {
    const names = messages.map((_, i) => `grp_${i}`)
    return {
      ...readerFor(names.map((name) => ({ name, status: 'STATUS_FAILED' }))),
      mirrorErrorCount: async (name) => {
        const m = messages[names.indexOf(name)]!
        return {
          count: repeat,
          source,
          messages: Array.from({ length: repeat }, () => m),
        }
      },
    }
  }

  /** Dispatch that commits state like the real `dispatchFinding`. */
  function committingTape() {
    const t = tape()
    return {
      ...t,
      dispatch: async (p: DispatchFindingParams) => {
        await t.dispatch(p)
        evaluateAlert(alertStateStore, {
          hostId: p.hostId,
          ruleId: p.ruleId,
          severity: p.severity,
        }).commit()
      },
    }
  }
  const settings = { logLevel: 'error', spikeCount: 50 } as const
  const run = (
    reader: PeerDBAlertSnapshotReader,
    t: {
      dispatch: (p: DispatchFindingParams) => Promise<void>
      audit: PeerDBAuditFn
    },
    logAlertSettings: {
      logLevel: 'error' | 'warn'
      spikeCount: number
    } = settings
  ) =>
    runPeerDBAlertCycle({
      reader,
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
      logAlertSettings,
    })
  const patternDispatches = (t: Tape) =>
    t.dispatches.filter((d) => d.ruleId.startsWith('peerdb-log-pattern:'))

  test('new patterns in one cycle notify as ONE grouped alert', async () => {
    const t = committingTape()
    const res = await run(readerOf(Object.values(MESSAGES)), t)
    const pd = patternDispatches(t)
    expect(pd).toHaveLength(1)
    expect(pd[0]!.ruleTitle).toBe('3 new PeerDB error patterns')
    expect(pd[0]!.severity).toBe('warning')
    expect(pd[0]!.label.split('\n')).toHaveLength(3)
    expect(pd[0]!.label).toContain('disk full on volume')
    expect(
      res.findings.filter((f) => f.checkId.startsWith('peerdb-log-pattern:'))
    ).toHaveLength(1)
  })

  test('the group title follows the log level', async () => {
    const t = committingTape()
    await run(readerOf([MESSAGES.disk, MESSAGES.slot]), t, {
      logLevel: 'warn',
      spikeCount: 50,
    })
    expect(patternDispatches(t)[0]!.ruleTitle).toBe('2 new PeerDB log patterns')
  })

  test('each pattern keeps its own state, so the next cycle stays quiet', async () => {
    const t = committingTape()
    const reader = readerOf(Object.values(MESSAGES))
    await run(reader, t)
    for (const m of Object.values(MESSAGES)) {
      expect(alertStateStore.get(stateKey(m))?.severity).toBe('warning')
    }
    const before = patternDispatches(t).length
    await run(reader, t)
    expect(patternDispatches(t)).toHaveLength(before)
  })

  test('resolution is per fingerprint', async () => {
    const t = committingTape()
    await run(readerOf(Object.values(MESSAGES)), t)
    // The disk pattern disappears; the other two keep firing.
    await run(readerOf([MESSAGES.slot, MESSAGES.auth]), t)
    const recoveries = patternDispatches(t).filter((d) => d.severity === 'ok')
    expect(recoveries.map((d) => d.ruleId)).toEqual([ruleOf(MESSAGES.disk)])
  })

  test('a spike keeps its own critical alert and stays out of the group', async () => {
    const t = committingTape()
    const reader: PeerDBAlertSnapshotReader = {
      ...readerOf([MESSAGES.disk, MESSAGES.slot, MESSAGES.auth]),
      mirrorErrorCount: async (name) => {
        const i = Number(name.split('_')[1])
        const m = Object.values(MESSAGES)[i]!
        const repeat = i === 0 ? 4 : 1
        return {
          count: repeat,
          source: 'log-api',
          messages: Array.from({ length: repeat }, () => m),
        }
      },
    }
    await run(reader, t, { logLevel: 'error', spikeCount: 4 })
    const pd = patternDispatches(t)
    const spike = pd.filter((d) => d.severity === 'critical')
    const grouped = pd.filter((d) => d.severity === 'warning')
    expect(spike.map((d) => d.ruleId)).toEqual([ruleOf(MESSAGES.disk)])
    expect(grouped).toHaveLength(1)
    expect(grouped[0]!.ruleTitle).toBe('2 new PeerDB error patterns')
    expect(grouped[0]!.label).not.toContain('disk full')
  })

  test('the spike count comes from the settings', async () => {
    const reader = readerOf([MESSAGES.disk], 3)
    const low = committingTape()
    await run(reader, low, { logLevel: 'error', spikeCount: 3 })
    expect(patternDispatches(low)[0]!.severity).toBe('critical')
    expect(patternDispatches(low)[0]!.critThreshold).toBe(3)
    for (const key of [...alertStateStore.entries()].map(([k]) => k)) {
      alertStateStore.delete(key)
    }
    const high = committingTape()
    await run(reader, high, { logLevel: 'error', spikeCount: 4 })
    expect(patternDispatches(high)[0]!.severity).toBe('warning')
  })

  test('a held group does not mark its members as seen', async () => {
    // A plain tape never commits state, like a dispatcher that was gated
    // (maintenance window, quiet hours, ack).
    const t = tape()
    const reader = readerOf([MESSAGES.disk, MESSAGES.slot])
    await run(reader, t)
    await run(reader, t)
    expect(patternDispatches(t)).toHaveLength(2)
    expect(alertStateStore.get(stateKey(MESSAGES.disk))).toBeUndefined()
  })

  test('dry-run never writes pattern state', async () => {
    const t = committingTape()
    await runPeerDBAlertCycle({
      reader: readerOf([MESSAGES.disk, MESSAGES.slot]),
      dispatch: t.dispatch,
      audit: t.audit,
      logAlertSettings: settings,
    })
    expect(alertStateStore.get(stateKey(MESSAGES.disk))).toBeUndefined()
  })
})

describe('runPeerDBAlertCycle — log level (#4445)', () => {
  const URL = 'http://flow-api:8113'
  let origUrl: string | undefined
  let origLevel: string | undefined
  let origFetch: typeof globalThis.fetch
  let origCacheTtl: string | undefined
  const requested: string[] = []

  beforeEach(() => {
    origUrl = process.env.PEERDB_API_URL
    origLevel = process.env.PEERDB_LOG_ALERT_LEVEL
    origFetch = globalThis.fetch
    process.env.PEERDB_API_URL = URL
    // peerdbFetch caches POST responses by path and body for 10s. Every test
    // here asks for the same mirror, so a cached ERROR read from an earlier
    // test (or file) would hide the request being asserted on.
    origCacheTtl = process.env.PEERDB_CACHE_TTL_MS
    process.env.PEERDB_CACHE_TTL_MS = '0'
    delete process.env.PEERDB_LOG_ALERT_LEVEL
    requested.length = 0
    globalThis.fetch = (async (
      input: RequestInfo | URL,
      init?: RequestInit
    ) => {
      const path = String(input).slice(URL.length)
      const json = (v: unknown) =>
        new Response(JSON.stringify(v), { status: 200 })
      if (path === '/v1/mirrors/list')
        return json({ mirrors: [{ name: 'm1' }] })
      if (path === '/v1/mirrors/status') {
        return json({ currentFlowState: 'STATUS_FAILED' })
      }
      if (path === '/v1/mirrors/logs') {
        requested.push(
          (JSON.parse(String(init?.body ?? '{}')) as { level: string }).level
        )
        return json({ logs: [] })
      }
      return json({})
    }) as typeof globalThis.fetch
  })
  afterEach(() => {
    globalThis.fetch = origFetch
    if (origCacheTtl === undefined) delete process.env.PEERDB_CACHE_TTL_MS
    else process.env.PEERDB_CACHE_TTL_MS = origCacheTtl
    if (origUrl === undefined) delete process.env.PEERDB_API_URL
    else process.env.PEERDB_API_URL = origUrl
    if (origLevel === undefined) delete process.env.PEERDB_LOG_ALERT_LEVEL
    else process.env.PEERDB_LOG_ALERT_LEVEL = origLevel
  })

  test('defaults to ERROR logs only', async () => {
    await runPeerDBAlertCycle({ audit: tape().audit })
    expect(requested).toEqual(['ERROR'])
  })

  test('PEERDB_LOG_ALERT_LEVEL=warn also requests WARN logs', async () => {
    process.env.PEERDB_LOG_ALERT_LEVEL = 'warn'
    await runPeerDBAlertCycle({ audit: tape().audit })
    expect(requested).toEqual(['ERROR', 'WARN'])
  })

  test('explicit settings beat the environment', async () => {
    process.env.PEERDB_LOG_ALERT_LEVEL = 'warn'
    await runPeerDBAlertCycle({
      audit: tape().audit,
      logAlertSettings: { logLevel: 'error', spikeCount: 50 },
    })
    expect(requested).toEqual(['ERROR'])
  })
})

// One source slot used to raise one critical per mirror of its peer: the peer's
// worst slot was attached to every mirror, QRep and completed ones included,
// and slots other tools own were counted as mirror lag.
describe('runPeerDBAlertCycle source slots', () => {
  const BIG_MB = 5000
  const SLOT_KEY = `${PEERDB_ALERT_HOST_ID}:${peerDBRuleIdForPeerSlot('source_a', 'other_tool_slot_1')}`
  const FIRED = {
    severity: 'warning' as const,
    updatedAt: 1,
    notifiedAt: 1,
    firstFiredAt: 1,
    lastNotifiedValue: BIG_MB,
  }

  interface SlotMirror {
    name: string
    isCdc: boolean
    status?: string
  }

  function slotReader(
    mirrors: SlotMirror[],
    slots: Array<{ slotName: string; lagInMb: number }>
  ): PeerDBAlertSnapshotReader {
    return {
      listMirrors: async () =>
        mirrors.map((m) => ({
          name: m.name,
          sourceName: 'source_a',
          isCdc: m.isCdc,
        })),
      mirrorStatus: async (name) => ({
        currentFlowState:
          mirrors.find((m) => m.name === name)?.status ?? 'STATUS_RUNNING',
      }),
      mirrorErrorCount: async () => ({ count: 0, source: 'log-api' }),
      peerSlots: async () => slots,
      listSourcePeers: async () => ['source_a'],
    }
  }

  async function run(
    reader: PeerDBAlertSnapshotReader,
    t: ReturnType<typeof tape> = tape()
  ) {
    const res = await runPeerDBAlertCycle({
      reader,
      dispatch: t.dispatch,
      audit: t.audit,
      dryRun: false,
      logAlertSettings: { logLevel: 'error', spikeCount: 50 },
    })
    return { res, t }
  }

  const mirrorDispatches = (t: Tape) =>
    t.dispatches.filter((d) => d.ruleId.startsWith('peerdb-mirror-health:'))
  const peerSlotDispatches = (t: Tape) =>
    t.dispatches.filter((d) => d.ruleId.startsWith('peerdb-peer-slot:'))

  test('a QRep mirror on a big-slot peer raises no mirror alert', async () => {
    const { t } = await run(
      slotReader(
        [{ name: 'mirror_1', isCdc: false }],
        [{ slotName: 'peerflow_slot_mirror_1', lagInMb: BIG_MB }]
      )
    )
    expect(mirrorDispatches(t)).toHaveLength(0)
  })

  test('a completed mirror raises no mirror alert', async () => {
    const { t } = await run(
      slotReader(
        [{ name: 'mirror_1', isCdc: true, status: 'STATUS_COMPLETED' }],
        [{ slotName: 'peerflow_slot_mirror_1', lagInMb: BIG_MB }]
      )
    )
    expect(mirrorDispatches(t)).toHaveLength(0)
  })

  test('a running CDC mirror still goes critical on its own slot', async () => {
    const { t } = await run(
      slotReader(
        [
          { name: 'mirror_1', isCdc: true },
          { name: 'mirror_2', isCdc: true },
        ],
        [
          { slotName: 'peerflow_slot_mirror_1', lagInMb: BIG_MB },
          { slotName: 'peerflow_slot_mirror_2', lagInMb: 1 },
        ]
      )
    )
    const sent = mirrorDispatches(t)
    expect(sent.map((d) => d.ruleId)).toEqual([RULE('mirror_1')])
    expect(sent[0]!.severity).toBe('critical')
    expect(peerSlotDispatches(t)).toHaveLength(0)
  })

  test('five mirrors on one peer give one peer alert, not five', async () => {
    const mirrors = [1, 2, 3, 4, 5].map((n) => `mirror_${n}`)
    const { res, t } = await run(
      slotReader(
        mirrors.map((name) => ({ name, isCdc: true })),
        [
          ...mirrors.map((name) => ({
            slotName: `peerflow_slot_${name}`,
            lagInMb: 1,
          })),
          { slotName: 'other_tool_slot_1', lagInMb: BIG_MB },
        ]
      )
    )
    expect(mirrorDispatches(t)).toHaveLength(0)
    const sent = peerSlotDispatches(t)
    expect(sent).toHaveLength(1)
    expect(sent[0]!.ruleId).toBe(
      peerDBRuleIdForPeerSlot('source_a', 'other_tool_slot_1')
    )
    expect(sent[0]!.severity).toBe('warning')
    expect(sent[0]!.label).toContain('other_tool_slot_1')
    expect(sent[0]!.label).toContain('source_a')
    expect(res.findings).toHaveLength(1)
  })

  test('a peer slot back under the warn threshold recovers', async () => {
    const reader = slotReader(
      [{ name: 'mirror_1', isCdc: true }],
      [
        { slotName: 'peerflow_slot_mirror_1', lagInMb: 1 },
        { slotName: 'other_tool_slot_1', lagInMb: 1 },
      ]
    )
    alertStateStore.set(SLOT_KEY, FIRED)
    const { t } = await run(reader)
    expect(peerSlotDispatches(t).map((d) => d.severity)).toEqual(['ok'])
  })

  test('a gone peer slot recovers only when the peer was read', async () => {
    const seed = () => alertStateStore.set(SLOT_KEY, FIRED)
    const mirrors = [{ name: 'mirror_1', isCdc: true }]

    seed()
    const readOk = await run(
      slotReader(mirrors, [{ slotName: 'peerflow_slot_mirror_1', lagInMb: 1 }])
    )
    expect(peerSlotDispatches(readOk.t).map((d) => d.severity)).toEqual(['ok'])

    seed()
    const readFailed = await run(slotReader(mirrors, []))
    expect(peerSlotDispatches(readFailed.t)).toHaveLength(0)
  })
})
