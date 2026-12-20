import type { PeerDBAlertSnapshotReader } from './alert-collector'
import type { PeerDBFetchFailure } from './peerdb-config'

import { collectPeerDBSignals, latestBatchEndMs } from './alert-collector'
import { classifyPeerDBMirror } from './alerting'
import {
  classifyPeerDBFetchFailure,
  describePeerDBFailure,
  PeerDBError,
  peerDBFailureLabel,
  peerdbFetch,
} from './peerdb-config'
import {
  DEFAULT_PEERDB_SWEEP_CONCURRENCY,
  mapWithPool,
  PEERDB_SWEEP_MAX_CONCURRENCY,
  resolvePeerDBSweepConcurrency,
  resolvePeerDBSweepMaxMirrors,
} from './sweep-pool'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'

function stubReader(
  overrides: Partial<PeerDBAlertSnapshotReader> = {}
): PeerDBAlertSnapshotReader {
  return {
    listMirrors: async () => [],
    mirrorStatus: async () => null,
    mirrorErrorCount: async () => ({ count: 0, source: 'log-api' }),
    peerSlots: async () => [],
    listSourcePeers: async () => [],
    ...overrides,
  }
}

describe('collectPeerDBSignals', () => {
  test('empty when no mirrors listed', async () => {
    const out = await collectPeerDBSignals(stubReader())
    expect(out.signals).toEqual([])
    expect(out.metrics.mirrorsChecked).toBe(0)
  })

  // #3675: "PeerDB said zero mirrors" and "we could not ask PeerDB" must not
  // collapse into the same empty result — only the second is an outage.
  test('zero mirrors is a clean listing, not a list failure', async () => {
    const out = await collectPeerDBSignals(stubReader())
    expect(out.configured).toBe(true)
    expect(out.listFailure).toBeNull()
  })

  test('a failed list call is reported as listFailure with its kind', async () => {
    const auth = await collectPeerDBSignals(
      stubReader({
        listMirrors: async () => {
          throw new PeerDBError('PeerDB API error 401', 401, 'auth')
        },
      })
    )
    expect(auth.signals).toEqual([])
    expect(auth.listFailure).toEqual({
      kind: 'auth',
      label: peerDBFailureLabel('auth'),
    })

    const refused = await collectPeerDBSignals(
      stubReader({
        listMirrors: async () => {
          throw new TypeError('fetch failed', {
            cause: { code: 'ECONNREFUSED' },
          })
        },
      })
    )
    expect(refused.listFailure?.kind).toBe('refused')
  })

  test('builds a signal from status + error count + its own slot lag', async () => {
    // Not STATUS_RUNNING, so the ERROR-log read is issued (#3677 skip rule).
    const out = await collectPeerDBSignals(
      stubReader({
        listMirrors: async () => [
          {
            name: 'pg_to_ch',
            sourceName: 'pg',
            status: 'STATUS_FAILED',
            isCdc: true,
          },
        ],
        mirrorStatus: async () => ({
          currentFlowState: 'STATUS_FAILED',
          lagSec: 45,
        }),
        mirrorErrorCount: async () => ({ count: 2, source: 'log-api' }),
        listSourcePeers: async () => ['pg'],
        peerSlots: async () => [
          { slotName: 'peerflow_slot_pg_to_ch', lagInMb: 12 },
        ],
      })
    )
    expect(out.signals).toHaveLength(1)
    const s = out.signals[0]!
    expect(s.flowName).toBe('pg_to_ch')
    expect(s.status).toBe('STATUS_FAILED')
    expect(s.lagSec).toBe(45)
    expect(s.recentErrorCount).toBe(2)
    expect(s.errorCountSource).toBe('log-api')
    expect(s.slotLagMb).toBe(12)
    expect(out.metrics.hasLagSample).toBe(true)
    expect(out.metrics.hasErrorSample).toBe(true)
    expect(out.metrics.hasSlotSample).toBe(true)
    expect(out.fleetMaxSlotLagMb).toBe(12)
  })

  test('unavailable error source is preserved, never coerced to zero-ok', async () => {
    const out = await collectPeerDBSignals(
      stubReader({
        // FAILED, so the logs read IS issued and its failure is observable.
        listMirrors: async () => [{ name: 'm' }],
        mirrorStatus: async () => ({ currentFlowState: 'STATUS_FAILED' }),
        mirrorErrorCount: async () => ({ count: 0, source: 'unavailable' }),
      })
    )
    expect(out.signals[0]!.errorCountSource).toBe('unavailable')
    expect(out.metrics.hasErrorSample).toBe(false)
  })

  test('marks snapshot stalled only after PEERDB_SNAPSHOT_STALL_MS', async () => {
    const hoursAgo = (h: number) =>
      new Date(Date.now() - h * 3_600_000).toISOString()
    const reader = (done: boolean, startTime?: string) =>
      stubReader({
        listMirrors: async () => [{ name: 'm' }],
        mirrorStatus: async () => ({
          currentFlowState: 'STATUS_SNAPSHOT',
          cdcStatus: {
            snapshotStatus: {
              clones: [
                {
                  tableName: 't',
                  fetchCompleted: done,
                  consolidateCompleted: done,
                  startTime,
                },
              ],
            },
          },
        }),
      })
    const stalled = async (r: PeerDBAlertSnapshotReader) =>
      (await collectPeerDBSignals(r)).signals[0]!.snapshotStalled
    // in progress is not an alert
    expect(await stalled(reader(false, hoursAgo(1)))).toBe(false)
    expect(await stalled(reader(false, hoursAgo(25)))).toBe(true)
    // age unknown: never claim a stall that cannot be shown
    expect(await stalled(reader(false))).toBe(false)
    // age is measured from the earliest clone start, not the newest
    expect(
      await stalled(
        stubReader({
          listMirrors: async () => [{ name: 'm' }],
          mirrorStatus: async () => ({
            currentFlowState: 'STATUS_SNAPSHOT',
            cdcStatus: {
              snapshotStatus: {
                clones: [
                  { tableName: 'a', startTime: hoursAgo(1) },
                  { tableName: 'b', startTime: hoursAgo(25) },
                ],
              },
            },
          }),
        })
      )
    ).toBe(true)
    // finished snapshot is never stalled, however old
    expect(await stalled(reader(true, hoursAgo(25)))).toBe(false)
  })

  test('never throws on a totally failing reader', async () => {
    const failing: PeerDBAlertSnapshotReader = {
      listMirrors: async () => {
        throw new Error('down')
      },
      mirrorStatus: async () => {
        throw new Error('down')
      },
      mirrorErrorCount: async () => {
        throw new Error('down')
      },
      peerSlots: async () => {
        throw new Error('down')
      },
      listSourcePeers: async () => {
        throw new Error('down')
      },
    }
    const out = await collectPeerDBSignals(failing)
    expect(out.signals).toEqual([])
  })

  test('one bad mirror does not block the rest', async () => {
    const out = await collectPeerDBSignals(
      stubReader({
        listMirrors: async () => [{ name: 'good' }, { name: 'bad' }],
        mirrorStatus: async (name) => {
          if (name === 'bad') throw new Error('boom')
          return { currentFlowState: 'STATUS_RUNNING' }
        },
      })
    )
    expect(out.signals).toHaveLength(2)
    expect(out.metrics.errored).toBe(1)
  })

  test('a 60-mirror fleet is collected whole — no fixed ceiling', async () => {
    const names = Array.from({ length: 60 }, (_, i) => ({ name: `m${i}` }))
    const out = await collectPeerDBSignals(
      stubReader({ listMirrors: async () => names })
    )
    // Pre-fix this was 50 of 60 with `mirrorsChecked: 50` and no hint that 10
    // mirrors were never read.
    expect(out.metrics.mirrorsListed).toBe(60)
    expect(out.metrics.mirrorsChecked).toBe(60)
    expect(out.metrics.partial).toBe(false)
    expect(out.metrics.unchecked).toBe(0)
    expect(out.signals).toHaveLength(60)
  })
})

// ---------------------------------------------------------------------------
// #3687 — no silent coverage ceiling; a short read must SAY it is short
// ---------------------------------------------------------------------------

describe('collectPeerDBSignals coverage (#3687)', () => {
  test('a 72-mirror fleet reads all 72 (the cap this issue removed)', async () => {
    const { reader, calls } = fleetReader({ count: 72 })
    const out = await collectPeerDBSignals(reader, { budgetMs: 10_000 })
    expect(out.metrics.mirrorsListed).toBe(72)
    expect(out.metrics.mirrorsChecked).toBe(72)
    expect(calls.status).toBe(72)
    expect(out.metrics.partial).toBe(false)
    expect(out.metrics.unchecked).toBe(0)
  })

  test('a mirror failing past any previous ceiling is now seen', async () => {
    // Position 60 of 72: pre-fix this produced NO signal at all, because the
    // list was sliced to 50 in list order.
    const { reader } = fleetReader({
      count: 72,
      statusOf: (i) => ({
        currentFlowState: i === 60 ? 'STATUS_FAILED' : 'STATUS_RUNNING',
      }),
    })
    const out = await collectPeerDBSignals(reader, { budgetMs: 10_000 })
    const atSixty = out.signals.find((s) => s.flowName === 'm60')!
    expect(atSixty.status).toBe('STATUS_FAILED')
    expect(classifyPeerDBMirror(atSixty).severity).toBe('error')
    expect(out.metrics.partial).toBe(false)
  })

  test('an explicit guard truncates but reports the shortfall', async () => {
    const { reader } = fleetReader({ count: 72 })
    const out = await collectPeerDBSignals(reader, {
      budgetMs: 10_000,
      maxMirrors: 50,
    })
    // The guard is honoured, and the operator can see exactly what it cost.
    expect(out.metrics.mirrorsListed).toBe(72)
    expect(out.metrics.mirrorsChecked).toBe(50)
    expect(out.metrics.partial).toBe(true)
    expect(out.metrics.unchecked).toBe(22)
  })

  test('a caller-supplied guard below 1 does not silently empty the fleet', async () => {
    // `slice(0, 0)` would return zero signals — a fleet reported as fully
    // covered while checking nothing.
    const { reader } = fleetReader({ count: 4 })
    const out = await collectPeerDBSignals(reader, {
      budgetMs: 10_000,
      maxMirrors: 0,
    })
    expect(out.metrics.mirrorsChecked).toBe(4)
    expect(out.metrics.partial).toBe(false)
  })

  test('worst case: a 500-mirror fleet on a short budget reports partial, not clean', async () => {
    // The load-bearing shape: with the ceiling gone, the budget is what stops
    // a large fleet, and a budget-truncated tick MUST NOT look complete.
    const names = Array.from({ length: 500 }, (_, i) => ({
      name: `m${i}`,
      sourceName: 'pg',
      status: 'STATUS_RUNNING',
    }))
    const out = await collectPeerDBSignals(
      stubReader({
        listMirrors: async () => names,
        mirrorStatus: async () => {
          await sleep(50)
          return { currentFlowState: 'STATUS_RUNNING' }
        },
      }),
      { concurrency: 4, budgetMs: 200 }
    )
    expect(out.metrics.mirrorsListed).toBe(500)
    expect(out.metrics.mirrorsChecked).toBeLessThan(500)
    expect(out.metrics.partial).toBe(true)
    expect(out.metrics.unchecked).toBe(500 - out.metrics.mirrorsChecked)
    expect(out.metrics.unchecked).toBeGreaterThan(0)
    // Deferral is not failure: an unread mirror must not be counted errored.
    expect(out.metrics.budgetDeferred).toBeGreaterThan(0)
    expect(out.metrics.errored).toBe(0)
  })

  test('budget deferral is never counted as an error', async () => {
    // A mirror the budget never reached has no signal; calling that `errored`
    // is what made every check look broken on a large fleet (#3677).
    const names = Array.from({ length: 40 }, (_, i) => ({ name: `m${i}` }))
    const out = await collectPeerDBSignals(
      stubReader({
        listMirrors: async () => names,
        mirrorStatus: async () => {
          await sleep(50)
          return { currentFlowState: 'STATUS_RUNNING' }
        },
      }),
      { concurrency: 2, budgetMs: 120 }
    )
    expect(out.metrics.budgetDeferred).toBeGreaterThan(0)
    expect(out.metrics.errored).toBe(0)
    // Every deferred signal is marked as having no readable status, so the
    // cycle holds a recovery for it instead of declaring it healthy.
    const unread = out.signals.filter((s) => !s.statusEndpointAvailable)
    expect(unread.length).toBe(out.metrics.unchecked)
  })

  test('a listing with no readable name is partial, not an empty clean tick', async () => {
    const out = await collectPeerDBSignals(
      stubReader({ listMirrors: async () => [{ name: '   ' } as never] })
    )
    expect(out.signals).toEqual([])
    expect(out.metrics.mirrorsListed).toBe(1)
    expect(out.metrics.partial).toBe(true)
    expect(out.metrics.unchecked).toBe(1)
  })

  test('env PEERDB_SWEEP_MAX_MIRRORS defaults to no guard and fails open', () => {
    const orig = process.env.PEERDB_SWEEP_MAX_MIRRORS
    try {
      delete process.env.PEERDB_SWEEP_MAX_MIRRORS
      expect(resolvePeerDBSweepMaxMirrors()).toBeNull()
      process.env.PEERDB_SWEEP_MAX_MIRRORS = '10'
      expect(resolvePeerDBSweepMaxMirrors()).toBe(10)
      // Junk must not become a silent ceiling that drops mirrors.
      process.env.PEERDB_SWEEP_MAX_MIRRORS = 'abc'
      expect(resolvePeerDBSweepMaxMirrors()).toBeNull()
      process.env.PEERDB_SWEEP_MAX_MIRRORS = '0'
      expect(resolvePeerDBSweepMaxMirrors()).toBeNull()
    } finally {
      if (orig === undefined) delete process.env.PEERDB_SWEEP_MAX_MIRRORS
      else process.env.PEERDB_SWEEP_MAX_MIRRORS = orig
    }
  })

  test('the env guard is honoured by the collector', async () => {
    const orig = process.env.PEERDB_SWEEP_MAX_MIRRORS
    try {
      process.env.PEERDB_SWEEP_MAX_MIRRORS = '5'
      const { reader } = fleetReader({ count: 12 })
      const out = await collectPeerDBSignals(reader, { budgetMs: 10_000 })
      expect(out.metrics.mirrorsChecked).toBe(5)
      expect(out.metrics.mirrorsListed).toBe(12)
      expect(out.metrics.partial).toBe(true)
    } finally {
      if (orig === undefined) delete process.env.PEERDB_SWEEP_MAX_MIRRORS
      else process.env.PEERDB_SWEEP_MAX_MIRRORS = orig
    }
  })
})

// ---------------------------------------------------------------------------
// #3677 — fan-out bounds, healthy-skip, and error classification
// ---------------------------------------------------------------------------

/**
 * Reader that simulates a PeerDB fleet with per-call latency and records peak
 * in-flight counts per method. `latencyMs` models the measured 0.3s–10s range
 * of `POST /v1/mirrors/logs` on a saturated catalog.
 */
function fleetReader(opts: {
  count: number
  latencyMs?: number
  logsLatencyMs?: number
  statusOf?: (i: number) => {
    currentFlowState: string
    errorMessage?: string
  }
  countFromLogs?: (i: number) => number
  /**
   * Charge each call one logical tick instead of a real timer, so a test can
   * count rounds (`ticks`) without measuring wall-clock time.
   */
  logicalClock?: boolean
}) {
  const latencyMs = opts.latencyMs ?? 0
  const logsLatencyMs = opts.logsLatencyMs ?? latencyMs
  const calls = { status: 0, logs: 0 }
  const inFlight = { status: 0, logs: 0 }
  const peak = { status: 0, logs: 0 }
  const logsFor: string[] = []
  // Logical clock: a call starts at the current tick and the clock only moves
  // forward when a call finishes, so calls issued together share a start tick
  // and calls awaited in turn line up end to start.
  let clock = 0
  const ticks: Array<{ start: number; end: number }> = []

  const track = (kind: 'status' | 'logs', delay: number) => {
    calls[kind]++
    inFlight[kind]++
    peak[kind] = Math.max(peak[kind], inFlight[kind])
    if (opts.logicalClock) {
      const start = clock
      return Promise.resolve().then(() => {
        inFlight[kind]--
        const end = start + 1
        clock = Math.max(clock, end)
        ticks.push({ start, end })
      })
    }
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        inFlight[kind]--
        resolve()
      }, delay)
    })
  }

  const reader: PeerDBAlertSnapshotReader = {
    listMirrors: async () =>
      Array.from({ length: opts.count }, (_, i) => ({
        name: `m${i}`,
        sourceName: 'pg',
      })),
    mirrorStatus: async (name) => {
      await track('status', latencyMs)
      const i = Number(name.slice(1))
      return opts.statusOf?.(i) ?? { currentFlowState: 'STATUS_RUNNING' }
    },
    mirrorErrorCount: async (name) => {
      await track('logs', logsLatencyMs)
      logsFor.push(name)
      const i = Number(name.slice(1))
      return {
        count: opts.countFromLogs?.(i) ?? 0,
        source: 'log-api' as const,
      }
    },
    peerSlots: async () => [],
    listSourcePeers: async () => [],
  }
  return { reader, calls, peak, logsFor, ticks }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('collectPeerDBSignals concurrency bound (#3677)', () => {
  test('peak in-flight never exceeds the configured pool size', async () => {
    // 24 mirrors at 20ms each. Unbounded, this would peak at 24; the pool of 4
    // must cap it at 4 for BOTH the status and the logs call.
    const { reader, peak } = fleetReader({
      count: 24,
      latencyMs: 20,
      statusOf: () => ({ currentFlowState: 'STATUS_FAILED' }),
    })

    await collectPeerDBSignals(reader, { concurrency: 4, budgetMs: 10_000 })

    expect(peak.status).toBeGreaterThan(1)
    expect(peak.status).toBeLessThanOrEqual(4)
    expect(peak.logs).toBeGreaterThan(1)
    expect(peak.logs).toBeLessThanOrEqual(4)
  })

  test('pool of 1 serialises every call', async () => {
    const { reader, peak } = fleetReader({
      count: 6,
      latencyMs: 10,
      statusOf: () => ({ currentFlowState: 'STATUS_FAILED' }),
    })

    await collectPeerDBSignals(reader, { concurrency: 1, budgetMs: 10_000 })

    expect(peak.status).toBe(1)
    expect(peak.logs).toBe(1)
  })

  test('the pool bounds the rounds — sequential-equivalent work is parallelised, not serialised', async () => {
    // 16 mirrors, each read once for status and once for logs: 32 reads. Serial
    // execution would need 32 rounds. A pool of 8 runs 16/8 = 2 waves per stage,
    // so 4 rounds. This is the assertion that the fix is a POOL and not "144
    // sequential timeouts". Rounds are logical ticks, never wall-clock time.
    const { reader, calls, ticks } = fleetReader({
      count: 16,
      statusOf: () => ({ currentFlowState: 'STATUS_FAILED' }),
      logicalClock: true,
    })

    const out = await collectPeerDBSignals(reader, {
      concurrency: 8,
      budgetMs: 10_000,
    })

    expect(out.metrics.mirrorsChecked).toBe(16)
    expect(out.metrics.budgetDeferred).toBe(0)
    const serialRounds = calls.status + calls.logs
    expect(serialRounds).toBe(32)
    const rounds =
      Math.max(...ticks.map((t) => t.end)) -
      Math.min(...ticks.map((t) => t.start))
    expect(rounds).toBe(4)
    expect(rounds).toBeLessThanOrEqual(serialRounds / 8)
  })

  test('a pool alone still overruns — the budget bounds total wall time', async () => {
    // Pool of 4 over 16 mirrors where EVERY call takes 300ms. Uncapped, the
    // fan-out needs 8 waves x 300ms = 2.4s per stage. With a 400ms budget the
    // collection must return near the budget, not near 2.4s: a bounded pool by
    // itself does NOT make the sweep fit its own tick.
    const { reader } = fleetReader({
      count: 16,
      latencyMs: 300,
      statusOf: () => ({ currentFlowState: 'STATUS_FAILED' }),
    })

    const started = Date.now()
    const out = await collectPeerDBSignals(reader, {
      concurrency: 4,
      budgetMs: 400,
    })
    const elapsed = Date.now() - started

    expect(elapsed).toBeLessThan(1_000)
    // Truncated work is reported as deferred, never as an error.
    expect(out.metrics.budgetDeferred).toBeGreaterThan(0)
    expect(out.metrics.signalsCollected).toBe(16)
  })

  test('budget-truncated mirrors read the SUSPICIOUS mirrors first', async () => {
    // 20 mirrors, pool 2, tiny budget: only the first few statuses are read.
    // The mirror list marks m0..m3 as not-running, so those must be the ones
    // that got a status — a budget-truncated tick must still see the mirrors
    // most likely to fire.
    const names = Array.from({ length: 20 }, (_, i) => ({
      name: `m${i}`,
      sourceName: 'pg',
      status: i < 4 ? 'STATUS_FAILED' : 'STATUS_RUNNING',
    }))
    const readStatuses: string[] = []
    const reader = stubReader({
      listMirrors: async () => names,
      mirrorStatus: async (name) => {
        readStatuses.push(name)
        await sleep(60)
        return { currentFlowState: 'STATUS_RUNNING' }
      },
    })

    await collectPeerDBSignals(reader, { concurrency: 2, budgetMs: 150 })

    expect(readStatuses.length).toBeLessThan(20)
    expect(readStatuses.slice(0, 4).sort()).toEqual(['m0', 'm1', 'm2', 'm3'])
  })

  test('env PEERDB_SWEEP_CONCURRENCY is honoured and clamped', () => {
    const orig = process.env.PEERDB_SWEEP_CONCURRENCY
    try {
      delete process.env.PEERDB_SWEEP_CONCURRENCY
      expect(resolvePeerDBSweepConcurrency()).toBe(
        DEFAULT_PEERDB_SWEEP_CONCURRENCY
      )
      process.env.PEERDB_SWEEP_CONCURRENCY = '3'
      expect(resolvePeerDBSweepConcurrency()).toBe(3)
      process.env.PEERDB_SWEEP_CONCURRENCY = '0'
      expect(resolvePeerDBSweepConcurrency()).toBe(
        DEFAULT_PEERDB_SWEEP_CONCURRENCY
      )
      process.env.PEERDB_SWEEP_CONCURRENCY = 'abc'
      expect(resolvePeerDBSweepConcurrency()).toBe(
        DEFAULT_PEERDB_SWEEP_CONCURRENCY
      )
      // A typo must never be able to restore the unbounded fan-out.
      process.env.PEERDB_SWEEP_CONCURRENCY = '100000'
      expect(resolvePeerDBSweepConcurrency()).toBe(PEERDB_SWEEP_MAX_CONCURRENCY)
    } finally {
      if (orig === undefined) delete process.env.PEERDB_SWEEP_CONCURRENCY
      else process.env.PEERDB_SWEEP_CONCURRENCY = orig
    }
  })
})

describe('collectPeerDBSignals healthy-skip rule (#3677)', () => {
  test('a running mirror with no errorMessage issues NO logs call', async () => {
    const { reader, logsFor } = fleetReader({ count: 50 })

    const out = await collectPeerDBSignals(reader, { budgetMs: 10_000 })

    // Pre-fix this was 50 logs calls; on the reported 72-mirror fleet the whole
    // ERROR-log read is what saturated the catalog.
    expect(logsFor).toEqual([])
    expect(out.metrics.errorLogReads).toBe(0)
    expect(out.metrics.errorLogsSkipped).toBe(50)
  })

  test('skipped is not unavailable — a healthy mirror is not errored or held', async () => {
    const { reader } = fleetReader({ count: 3 })

    const out = await collectPeerDBSignals(reader, { budgetMs: 10_000 })

    expect(out.metrics.errored).toBe(0)
    for (const s of out.signals) {
      expect(s.errorCountSource).toBe('skipped')
      expect(s.statusEndpointAvailable).toBe(true)
    }
    // Classified ok, with the skip recorded but never as a failure.
    for (const s of out.signals) {
      const c = classifyPeerDBMirror(s)
      expect(c.severity).toBe('ok')
      expect(c.reasons).not.toContain('error-count-unavailable')
    }
  })

  test('logs ARE read for a non-running mirror', async () => {
    const { reader, logsFor } = fleetReader({
      count: 4,
      statusOf: (i) => ({
        currentFlowState: i === 2 ? 'STATUS_FAILED' : 'STATUS_RUNNING',
      }),
      countFromLogs: () => 9,
    })

    const out = await collectPeerDBSignals(reader, { budgetMs: 10_000 })

    expect(logsFor).toEqual(['m2'])
    expect(out.metrics.errorLogReads).toBe(1)
    expect(out.signals.find((s) => s.flowName === 'm2')!.recentErrorCount).toBe(
      9
    )
  })

  test('logs ARE read when a running mirror carries an errorMessage', async () => {
    const { reader, logsFor } = fleetReader({
      count: 3,
      statusOf: (i) => ({
        currentFlowState: 'STATUS_RUNNING',
        errorMessage: i === 1 ? 'wal reader crashed' : undefined,
      }),
    })

    await collectPeerDBSignals(reader, { budgetMs: 10_000 })

    expect(logsFor).toEqual(['m1'])
  })

  test('an unreadable status does NOT trigger a logs call (no second storm)', async () => {
    // Pre-fix, a status timeout was paired with an already-in-flight logs call.
    // When the catalog is saturated (the reported failure) that doubled the
    // load exactly when it hurt most.
    let logsCalls = 0
    const reader = stubReader({
      listMirrors: async () => [{ name: 'm' }],
      mirrorStatus: async () => null,
      mirrorErrorCount: async () => {
        logsCalls++
        return { count: 0, source: 'log-api' as const }
      },
    })

    const out = await collectPeerDBSignals(reader, { budgetMs: 10_000 })

    expect(logsCalls).toBe(0)
    expect(out.metrics.errored).toBe(1)
  })

  test('measured fleet shape: 72 mirrors -> 72 status calls, ~0 logs calls', async () => {
    // The reported deployment. One `logs` call costs 0.3s–14s there while
    // `status` alone answers 72 in 1.8s.
    const { reader, calls, logsFor } = fleetReader({ count: 72 })

    const out = await collectPeerDBSignals(reader, {
      concurrency: 8,
      budgetMs: 10_000,
    })

    // All 72 are read (the pre-existing PEERDB_ALERT_MAX_MIRRORS cap is gone,
    // #3687) and the coverage answer says the tick was complete. The point is
    // still the logs column — pre-fix this issued one `POST /v1/mirrors/logs`
    // per collected mirror, i.e. 72 catalog scans per 10-minute tick; now it
    // issues none.
    expect(out.metrics.mirrorsListed).toBe(72)
    expect(out.metrics.mirrorsChecked).toBe(72)
    expect(out.metrics.partial).toBe(false)
    expect(calls.status).toBe(72)
    expect(logsFor).toEqual([])
    expect(out.metrics.errored).toBe(0)
    expect(out.metrics.errorLogReads).toBe(0)
  })
})

describe('PeerDB fetch failure classification (#3677)', () => {
  test('a fetch-timeout AbortError is a timeout, not a connection failure', async () => {
    const origUrl = process.env.PEERDB_API_URL
    const origFetch = globalThis.fetch
    try {
      process.env.PEERDB_API_URL = 'http://flow-api:8113'
      globalThis.fetch = (async () => {
        const err = new Error('The operation was aborted')
        err.name = 'AbortError'
        throw err
      }) as typeof globalThis.fetch

      let thrown: unknown
      try {
        await peerdbFetch('/v1/abort-classify-check')
      } catch (e) {
        thrown = e
      }

      expect(thrown).toBeInstanceOf(PeerDBError)
      const err = thrown as PeerDBError
      // Pre-fix this reported status 502 with a "connection failed" log, which
      // sent operators hunting a network fault that did not exist.
      expect(err.kind).toBe('timeout')
      expect(err.message).toContain('timed out')
      expect(err.message).not.toContain('Failed to reach')
    } finally {
      globalThis.fetch = origFetch
      if (origUrl === undefined) delete process.env.PEERDB_API_URL
      else process.env.PEERDB_API_URL = origUrl
    }
  })

  test('classifyPeerDBFetchFailure separates timeout / abort / auth / refused', () => {
    const abort = new Error('aborted')
    abort.name = 'AbortError'
    const refused = Object.assign(new TypeError('fetch failed'), {
      cause: Object.assign(new Error('connect ECONNREFUSED'), {
        code: 'ECONNREFUSED',
      }),
    })
    const dns = Object.assign(new TypeError('fetch failed'), {
      cause: Object.assign(new Error('getaddrinfo'), { code: 'ENOTFOUND' }),
    })

    // Timeout and abort are distinguished by WHO aborted.
    expect(classifyPeerDBFetchFailure(abort)).toBe('timeout')
    expect(classifyPeerDBFetchFailure(abort, { callerAborted: true })).toBe(
      'aborted'
    )
    expect(classifyPeerDBFetchFailure(refused)).toBe('refused')
    expect(classifyPeerDBFetchFailure(dns)).toBe('dns')
    expect(classifyPeerDBFetchFailure(new PeerDBError('x', 401, 'auth'))).toBe(
      'auth'
    )
    expect(
      classifyPeerDBFetchFailure(new PeerDBError('x', 503, 'unconfigured'))
    ).toBe('unconfigured')
  })

  test('every failure kind has a distinct label', () => {
    const kinds: PeerDBFetchFailure[] = [
      'unconfigured',
      'timeout',
      'aborted',
      'auth',
      'refused',
      'dns',
      'tls',
      'network',
      'upstream',
    ]
    const labels = kinds.map(peerDBFailureLabel)
    expect(new Set(labels).size).toBe(kinds.length)
    // A timeout must not read as a connectivity failure.
    expect(peerDBFailureLabel('timeout')).toContain('timed out')
    expect(peerDBFailureLabel('timeout')).not.toContain('unreachable')
  })

  test('describePeerDBFailure lifts name/message/cause.code out of the Error', () => {
    // `cause` is non-enumerable in a real `fetch` failure, exactly as in the
    // reported `"err":{}` log line.
    const inner = Object.assign(new Error('connect ECONNREFUSED'), {
      code: 'ECONNREFUSED',
    })
    const refused = new TypeError('fetch failed')
    Object.defineProperty(refused, 'cause', {
      value: inner,
      enumerable: false,
    })
    // The reported bug: `JSON.stringify(new Error(...))` is `{}` — the name,
    // the message and the cause code all vanish.
    expect(JSON.stringify(refused)).toBe('{}')
    const described = describePeerDBFailure(refused)
    expect(described.errName).toBe('TypeError')
    expect(described.errMessage).toBe('fetch failed')
    expect(described.causeCode).toBe('ECONNREFUSED')
  })

  test('the timeout log line names the failure instead of "connection failed"', async () => {
    const origUrl = process.env.PEERDB_API_URL
    const origFetch = globalThis.fetch
    const lines: string[] = []
    const origConsoleError = console.error
    try {
      process.env.PEERDB_API_URL = 'http://flow-api:8113'
      console.error = (...args: unknown[]) => {
        lines.push(String(args[0]))
      }
      globalThis.fetch = (async () => {
        const err = new Error('The operation was aborted')
        err.name = 'AbortError'
        throw err
      }) as typeof globalThis.fetch

      await peerdbFetch('/v1/log-line-check').catch(() => {})

      const emitted = lines.find((l) => l.includes('[PeerDB]')) ?? ''
      expect(emitted).not.toContain('connection failed')
      expect(emitted).toContain('timed out')
      // The cause fields that used to serialise to `"err":{}` are present.
      expect(emitted).toContain('AbortError')
      expect(emitted).toContain('kind')
    } finally {
      console.error = origConsoleError
      globalThis.fetch = origFetch
      if (origUrl === undefined) delete process.env.PEERDB_API_URL
      else process.env.PEERDB_API_URL = origUrl
    }
  })
})

describe('mapWithPool', () => {
  test('preserves order and reports aborted items', async () => {
    const controller = new AbortController()
    const out = await mapWithPool(
      [1, 2, 3, 4],
      2,
      async (n) => {
        if (n === 1) controller.abort()
        return n * 10
      },
      controller.signal
    )
    const done = out.filter((o) => o.kind === 'done')
    expect(done.map((o) => (o.kind === 'done' ? o.value : null))).toContain(10)
    expect(out.some((o) => o.kind === 'aborted')).toBe(true)
  })

  test('an empty input is a no-op', async () => {
    expect(await mapWithPool([], 4, async () => 1)).toEqual([])
  })
})

// A slot's lag is the owning CDC mirror's lag. It must not leak onto the other
// mirrors of the peer, onto mirrors that use no slot, or in from slots that
// belong to other tools.
describe('collectPeerDBSignals slot ownership', () => {
  type Listed = Array<{
    name: string
    isCdc?: boolean
    status?: string
  }>

  async function collect(
    mirrors: Listed,
    slots: Array<{ slotName?: string; lagInMb?: number }>
  ) {
    return collectPeerDBSignals(
      stubReader({
        listMirrors: async () =>
          mirrors.map((m) => ({ ...m, sourceName: 'source_a' })),
        mirrorStatus: async (name) => ({
          currentFlowState:
            mirrors.find((m) => m.name === name)?.status ?? 'STATUS_RUNNING',
        }),
        listSourcePeers: async () => ['source_a'],
        peerSlots: async () => slots,
      })
    )
  }

  const BIG = 5000

  test('a QRep mirror gets no slot lag from a big slot on its peer', async () => {
    const out = await collect(
      [{ name: 'mirror_1', isCdc: false }],
      [{ slotName: 'peerflow_slot_mirror_1', lagInMb: BIG }]
    )
    expect(out.signals[0]!.slotLagMb).toBeNull()
    expect(out.fleetMaxSlotLagMb).toBeNull()
  })

  test('a completed mirror gets no slot lag', async () => {
    const out = await collect(
      [{ name: 'mirror_1', isCdc: true, status: 'STATUS_COMPLETED' }],
      [{ slotName: 'peerflow_slot_mirror_1', lagInMb: BIG }]
    )
    expect(out.signals[0]!.slotLagMb).toBeNull()
    // The slot is still on the source holding WAL, so the peer reports it.
    expect(out.peerSlots).toEqual([
      { peer: 'source_a', slotName: 'peerflow_slot_mirror_1', lagMb: BIG },
    ])
  })

  test('a running CDC mirror gets the lag of its own slot only', async () => {
    const out = await collect(
      [
        { name: 'mirror_1', isCdc: true },
        { name: 'mirror_2', isCdc: true },
      ],
      [
        { slotName: 'peerflow_slot_mirror_1', lagInMb: BIG },
        { slotName: 'peerflow_slot_mirror_2', lagInMb: 3 },
      ]
    )
    expect(out.signals.map((s) => s.slotLagMb)).toEqual([BIG, 3])
    expect(out.fleetMaxSlotLagMb).toBe(BIG)
    expect(out.peerSlots).toEqual([])
  })

  test('a slot no mirror owns is a peer slot, not mirror lag', async () => {
    const out = await collect(
      [
        { name: 'mirror_1', isCdc: true },
        { name: 'mirror_2', isCdc: true },
      ],
      [
        { slotName: 'peerflow_slot_mirror_1', lagInMb: 1 },
        { slotName: 'peerflow_slot_mirror_2', lagInMb: 2 },
        { slotName: 'other_tool_slot_1', lagInMb: BIG },
      ]
    )
    expect(out.signals.map((s) => s.slotLagMb)).toEqual([1, 2])
    expect(out.fleetMaxSlotLagMb).toBe(2)
    expect(out.peerSlots).toEqual([
      { peer: 'source_a', slotName: 'other_tool_slot_1', lagMb: BIG },
    ])
    expect(out.slotPeersRead).toEqual(['source_a'])
  })

  test('a failed slot read leaves no peer marked as read', async () => {
    const out = await collect([{ name: 'mirror_1', isCdc: true }], [])
    expect(out.signals[0]!.slotLagMb).toBeNull()
    expect(out.slotPeersRead).toEqual([])
  })
})

describe('defaultReader via mocked peerdbFetch', () => {
  const URL = 'http://flow-api:8113'
  let origUrl: string | undefined
  let origPassword: string | undefined
  let origScheme: string | undefined
  let origFetch: typeof globalThis.fetch

  const responses: Record<string, unknown> = {
    '/v1/mirrors/list': {
      mirrors: [
        { name: 'alert-cycle-e2e', sourceName: 'pg-src', isCdc: true },
      ],
    },
    '/v1/peers/list': { sourceItems: [{ name: 'pg-src' }] },
  }

  afterEach(() => {
    globalThis.fetch = origFetch
    if (origUrl === undefined) delete process.env.PEERDB_API_URL
    else process.env.PEERDB_API_URL = origUrl
    if (origPassword === undefined) delete process.env.PEERDB_PASSWORD
    else process.env.PEERDB_PASSWORD = origPassword
    if (origScheme === undefined) delete process.env.PEERDB_AUTH_SCHEME
    else process.env.PEERDB_AUTH_SCHEME = origScheme
  })

  test('reads status, shared-contract logs envelope, and slots', async () => {
    origUrl = process.env.PEERDB_API_URL
    origPassword = process.env.PEERDB_PASSWORD
    origScheme = process.env.PEERDB_AUTH_SCHEME
    origFetch = globalThis.fetch
    process.env.PEERDB_API_URL = URL
    process.env.PEERDB_PASSWORD = 'alert-token'
    process.env.PEERDB_AUTH_SCHEME = 'bearer'
    const seenAuth: string[] = []
    globalThis.fetch = (async (
      input: RequestInfo | URL,
      init?: RequestInit
    ) => {
      const headers = (init?.headers ?? {}) as Record<string, string>
      seenAuth.push(headers.Authorization ?? '')
      const url = String(input)
      const path = url.slice(URL.length)
      if (path === '/v1/mirrors/status') {
        // Not running, so the ERROR-log read below is issued (#3677 skip rule).
        return new Response(
          JSON.stringify({
            currentFlowState: 'STATUS_FAILED',
            lagSec: 61,
          }),
          { status: 200 }
        )
      }
      if (path === '/v1/mirrors/logs') {
        // Error-lane envelope alias `{logs}` + mixed levels: only ERROR counts.
        // The shared mirror-logs contract owns casing/aliases (#3409).
        const body = JSON.parse(String(init?.body ?? '{}')) as Record<
          string,
          unknown
        >
        expect(body.level).toBe('ERROR')
        return new Response(
          JSON.stringify({
            logs: [
              { message: 'wal reader crashed', level: 'ERROR' },
              { message: 'all good', level: 'INFO' },
            ],
          }),
          { status: 200 }
        )
      }
      if (path === '/v1/peers/slots/pg-src') {
        return new Response(
          JSON.stringify({
            slotData: [
              { slotName: 'peerflow_slot_alert-cycle-e2e', lagInMb: 7 },
            ],
          }),
          { status: 200 }
        )
      }
      const hit = responses[path]
      if (hit !== undefined) {
        return new Response(JSON.stringify(hit), { status: 200 })
      }
      return new Response('{}', { status: 200 })
    }) as typeof globalThis.fetch

    // Reach the default reader by omitting the injected reader.
    const out = await collectPeerDBSignals(undefined)
    expect(out.signals).toHaveLength(1)
    const s = out.signals[0]!
    expect(s.flowName).toBe('alert-cycle-e2e')
    expect(s.lagSec).toBe(61)
    expect(s.recentErrorCount).toBe(1)
    expect(s.errorCountSource).toBe('log-api')
    expect(seenAuth.length).toBeGreaterThan(0)
    expect(seenAuth.every((auth) => auth === 'Bearer alert-token')).toBe(true)
    expect(s.slotLagMb).toBe(7)
  })
})

// #4051 — `/v1/peers/list` `items` is ALL peers. Destination peers answer the
// slots call with 400 unsupported operation, so they must never be asked.
describe('defaultReader source-peer selection (#4051)', () => {
  const URL = 'http://flow-api:8113'
  let origUrl: string | undefined
  let origTtl: string | undefined
  let origFetch: typeof globalThis.fetch

  beforeEach(() => {
    origUrl = process.env.PEERDB_API_URL
    origTtl = process.env.PEERDB_CACHE_TTL_MS
    origFetch = globalThis.fetch
    process.env.PEERDB_API_URL = URL
    // The response cache is module-level: without this every test after the
    // first would read the first test's `/v1/peers/list`.
    process.env.PEERDB_CACHE_TTL_MS = '0'
  })
  afterEach(() => {
    globalThis.fetch = origFetch
    if (origUrl === undefined) delete process.env.PEERDB_API_URL
    else process.env.PEERDB_API_URL = origUrl
    if (origTtl === undefined) delete process.env.PEERDB_CACHE_TTL_MS
    else process.env.PEERDB_CACHE_TTL_MS = origTtl
  })

  async function slotPathsRequested(peersList: unknown): Promise<string[]> {
    const paths: string[] = []
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const path = String(input).slice(URL.length)
      paths.push(path)
      if (path === '/v1/mirrors/list') {
        return new Response(
          JSON.stringify({ mirrors: [{ name: 'm', sourceName: 'pg-a' }] }),
          { status: 200 }
        )
      }
      if (path === '/v1/peers/list') {
        return new Response(JSON.stringify(peersList), { status: 200 })
      }
      if (path.startsWith('/v1/peers/slots/')) {
        return new Response(JSON.stringify({ slotData: [{ lagInMb: 1 }] }), {
          status: 200,
        })
      }
      return new Response('{}', { status: 200 })
    }) as typeof globalThis.fetch
    await collectPeerDBSignals(undefined)
    return paths.filter((p) => p.startsWith('/v1/peers/slots/')).sort()
  }

  test('destination peers in `items` are never asked for slots', async () => {
    const slots = await slotPathsRequested({
      items: [
        { name: 'pg-a', type: 'POSTGRES' },
        { name: 'ch-dest', type: 'CLICKHOUSE' },
        { name: 'bq-dest', type: 8 },
      ],
      sourceItems: [{ name: 'pg-a', type: 'POSTGRES' }],
      destinationItems: [{ name: 'ch-dest', type: 'CLICKHOUSE' }],
    })
    expect(slots).toEqual(['/v1/peers/slots/pg-a'])
  })

  test('POSTGRES-typed `items` (name or ordinal) are asked when sourceItems is absent', async () => {
    const slots = await slotPathsRequested({
      items: [
        { name: 'pg-a', type: 'POSTGRES' },
        { name: 'pg-b', type: 3 },
        { name: 'ch-dest', type: 'CLICKHOUSE' },
        { name: 'untyped' },
      ],
    })
    expect(slots).toEqual(['/v1/peers/slots/pg-a', '/v1/peers/slots/pg-b'])
  })

  test('a peer in both lists is asked once', async () => {
    const slots = await slotPathsRequested({
      items: [{ name: 'pg-a', type: 'POSTGRES' }],
      sourceItems: [{ name: 'pg-a' }],
    })
    expect(slots).toEqual(['/v1/peers/slots/pg-a'])
  })
})

// ---------------------------------------------------------------------------
// #4029 — the health list call retries once inside the same sweep, and gives
// the retry up for failures a retry cannot fix. Without the retry a single
// dropped connection became a `peerdb-api-health` incident; without the
// give-up rule a wrong password would be tried twice per sweep.
// ---------------------------------------------------------------------------
describe('defaultReader health-list retry (#4029)', () => {
  const URL = 'http://flow-api:8113'
  let origUrl: string | undefined
  let origPassword: string | undefined
  let origHealthTimeout: string | undefined
  let origFetch: typeof globalThis.fetch
  let listCalls = 0

  beforeEach(() => {
    origUrl = process.env.PEERDB_API_URL
    origPassword = process.env.PEERDB_PASSWORD
    origHealthTimeout = process.env.PEERDB_HEALTH_TIMEOUT_MS
    origFetch = globalThis.fetch
    listCalls = 0
    process.env.PEERDB_API_URL = URL
    delete process.env.PEERDB_PASSWORD
    delete process.env.PEERDB_HEALTH_TIMEOUT_MS
    // Fresh cache namespace per test (the response cache is module-level).
    process.env.PEERDB_CACHE_TTL_MS = '0'
  })

  afterEach(() => {
    globalThis.fetch = origFetch
    if (origUrl === undefined) delete process.env.PEERDB_API_URL
    else process.env.PEERDB_API_URL = origUrl
    if (origPassword === undefined) delete process.env.PEERDB_PASSWORD
    else process.env.PEERDB_PASSWORD = origPassword
    if (origHealthTimeout === undefined) {
      delete process.env.PEERDB_HEALTH_TIMEOUT_MS
    } else {
      process.env.PEERDB_HEALTH_TIMEOUT_MS = origHealthTimeout
    }
  })

  test('a transient failure is absorbed by one retry, so the sweep sees a fleet', async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const path = String(input).slice(URL.length)
      if (path === '/v1/mirrors/list') {
        listCalls++
        if (listCalls === 1) throw new TypeError('fetch failed')
        return new Response(
          JSON.stringify({ mirrors: [{ name: 'retry_a' }] }),
          {
            status: 200,
          }
        )
      }
      return new Response('{}', { status: 200 })
    }) as typeof globalThis.fetch

    const out = await collectPeerDBSignals(undefined)
    expect(listCalls).toBe(2)
    expect(out.listFailure).toBeNull()
    expect(out.signals.map((s) => s.flowName)).toEqual(['retry_a'])
  })

  test('a persistent failure retries once and then still reports the outage', async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      if (String(input).slice(URL.length) === '/v1/mirrors/list') {
        listCalls++
        throw new TypeError('fetch failed')
      }
      return new Response('{}', { status: 200 })
    }) as typeof globalThis.fetch

    const out = await collectPeerDBSignals(undefined)
    expect(listCalls).toBe(2)
    expect(out.configured).toBe(true)
    expect(out.listFailure).not.toBeNull()
  })

  test('auth failure is not retried — a wrong password gets the same answer twice', async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      if (String(input).slice(URL.length) === '/v1/mirrors/list') {
        listCalls++
        return new Response('nope', { status: 401, statusText: 'Unauthorized' })
      }
      return new Response('{}', { status: 200 })
    }) as typeof globalThis.fetch

    const out = await collectPeerDBSignals(undefined)
    expect(listCalls).toBe(1)
    expect(out.listFailure?.kind).toBe('auth')
  })

  test('the health call gets PEERDB_HEALTH_TIMEOUT_MS while the rest do not', async () => {
    process.env.PEERDB_HEALTH_TIMEOUT_MS = '27000'
    process.env.PEERDB_FETCH_TIMEOUT_MS = '10000'
    const deadlines: number[] = []
    const originalSetTimeout = globalThis.setTimeout
    globalThis.setTimeout = ((
      callback: (...args: unknown[]) => void,
      ms?: number,
      ...args: unknown[]
    ) => {
      const n = Number(ms)
      if (n > 0) deadlines.push(n)
      return originalSetTimeout(callback, 0, ...args)
    }) as unknown as typeof globalThis.setTimeout
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const path = String(input).slice(URL.length)
      if (path === '/v1/mirrors/list') {
        return new Response(JSON.stringify({ mirrors: [{ name: 'to_a' }] }), {
          status: 200,
        })
      }
      if (path === '/v1/mirrors/status') {
        return new Response(
          JSON.stringify({ currentFlowState: 'STATUS_RUNNING' }),
          {
            status: 200,
          }
        )
      }
      return new Response('{}', { status: 200 })
    }) as typeof globalThis.fetch

    try {
      await collectPeerDBSignals(undefined)
    } finally {
      globalThis.setTimeout = originalSetTimeout
    }
    expect(deadlines).toContain(27_000)
    // The per-mirror reads still use the shared timeout.
    expect(deadlines).toContain(10_000)
  })
})

describe('lastSyncedAtMs (#3675 stale-sync)', () => {
  test('latestBatchEndMs takes the newest parseable endTime', () => {
    expect(
      latestBatchEndMs([
        { endTime: '2026-10-01T00:00:00Z' },
        { endTime: '2026-10-01T01:00:00Z' },
        { endTime: 'junk' },
        null,
        {},
      ])
    ).toBe(Date.parse('2026-10-01T01:00:00Z'))
    // numeric epoch seconds and ms
    expect(latestBatchEndMs([{ endTime: '1000' }])).toBe(1_000_000)
    expect(latestBatchEndMs([{ endTime: 1_800_000_000_000 }])).toBe(
      1_800_000_000_000
    )
    expect(latestBatchEndMs([])).toBeNull()
    expect(latestBatchEndMs([{ endTime: '' }])).toBeNull()
  })

  test('collector fills lastSyncedAtMs from cdcStatus.cdcBatches', async () => {
    const end = '2026-10-01T01:00:00Z'
    const read = (cdcStatus?: object) =>
      collectPeerDBSignals(
        stubReader({
          listMirrors: async () => [{ name: 'm' }],
          mirrorStatus: async () => ({
            currentFlowState: 'STATUS_RUNNING',
            cdcStatus,
          }),
        })
      )
    expect(
      (await read({ cdcBatches: [{ endTime: end }] })).signals[0]!
        .lastSyncedAtMs
    ).toBe(Date.parse(end))
    // no batches reported: unknown, never a fabricated timestamp
    expect((await read({})).signals[0]!.lastSyncedAtMs).toBeNull()
    expect((await read()).signals[0]!.lastSyncedAtMs).toBeNull()
  })
})

describe('defaultReader log level (#4445)', () => {
  const URL = 'http://flow-api:8113'
  let origUrl: string | undefined
  let origFetch: typeof globalThis.fetch
  let origCacheTtl: string | undefined

  beforeEach(() => {
    origUrl = process.env.PEERDB_API_URL
    origFetch = globalThis.fetch
    process.env.PEERDB_API_URL = URL
    // peerdbFetch caches POST responses by path and body for 10s. Every test
    // here asks for the same mirror, so a cached ERROR read from an earlier
    // test (or file) would hide the request being asserted on.
    origCacheTtl = process.env.PEERDB_CACHE_TTL_MS
    process.env.PEERDB_CACHE_TTL_MS = '0'
  })
  afterEach(() => {
    globalThis.fetch = origFetch
    if (origCacheTtl === undefined) delete process.env.PEERDB_CACHE_TTL_MS
    else process.env.PEERDB_CACHE_TTL_MS = origCacheTtl
    if (origUrl === undefined) delete process.env.PEERDB_API_URL
    else process.env.PEERDB_API_URL = origUrl
  })

  /** A failed mirror whose log API answers per requested level. */
  function install(requested: string[]) {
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
        const level = (
          JSON.parse(String(init?.body ?? '{}')) as { level?: string }
        ).level as string
        requested.push(level)
        return json({
          logs:
            level === 'WARN'
              ? [{ message: 'slot is lagging', level: 'WARN' }]
              : [{ message: 'wal reader crashed', level: 'ERROR' }],
        })
      }
      return json({})
    }) as typeof globalThis.fetch
  }

  test('error (default) asks for ERROR logs only', async () => {
    const requested: string[] = []
    install(requested)
    const out = await collectPeerDBSignals(undefined)
    expect(requested).toEqual(['ERROR'])
    expect(out.errorLogs.map((l) => l.message)).toEqual(['wal reader crashed'])
  })

  test('warn asks for ERROR and WARN logs; the error count stays ERROR-only', async () => {
    const requested: string[] = []
    install(requested)
    const out = await collectPeerDBSignals(undefined, { logLevel: 'warn' })
    expect(requested).toEqual(['ERROR', 'WARN'])
    expect(out.errorLogs.map((l) => l.message).sort()).toEqual([
      'slot is lagging',
      'wal reader crashed',
    ])
    expect(out.signals[0]!.recentErrorCount).toBe(1)
  })
})
