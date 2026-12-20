/**
 * `useErrorCountdown` — the auto-reset countdown on the full error alert.
 *
 * The bug these tests pin: the completion callback used to be called from
 * INSIDE the `setCountdown` updater, which React requires to be pure and may
 * invoke twice (StrictMode / concurrent replay). The callback identity was
 * also an interval-effect dependency, so an unstable prop tore the timer down
 * and restarted it on every render.
 *
 * Uses `happy-dom` + `react-dom/client` + `act` (the harness from
 * `components/dashboard/time-range-context.test.tsx`) and bun:test fake
 * timers to drive the 1-second interval deterministically.
 */

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

const savedActEnv = (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean })
  .IS_REACT_ACT_ENVIRONMENT

beforeAll(() => {
  GlobalRegistrator.register()
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
})

afterAll(async () => {
  await GlobalRegistrator.unregister()
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = savedActEnv
})

const roots: { unmount: () => void }[] = []

beforeEach(() => {
  jest.useFakeTimers()
})

afterEach(async () => {
  const { act } = await import('react')
  await act(async () => {
    for (const root of roots.splice(0)) root.unmount()
  })
  document.body.replaceChildren()
  jest.useRealTimers()
})

/**
 * Mount the hook behind a probe component and expose handles the test drives:
 * the latest hook value, a re-render with a NEW callback identity, a timer
 * advance, and `resetCountdown`.
 */
async function mountCountdown(initialSeconds: number, onComplete: () => void) {
  const { act, createElement } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const { useErrorCountdown } = await import('./use-error-countdown')

  const seen: ReturnType<typeof useErrorCountdown>[] = []
  function Probe({ callback }: { callback: () => void }) {
    seen.push(
      useErrorCountdown({
        onCountdownComplete: callback,
        initialSeconds,
      })
    )
    return null
  }

  // StrictMode (the app's dev default) double-invokes state updaters to
  // surface impure ones, which is exactly the bug the hook must not have.
  const { StrictMode } = await import('react')
  const element = (callback: () => void) =>
    createElement(StrictMode, null, createElement(Probe, { callback }))

  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)

  await act(async () => {
    root.render(element(onComplete))
  })

  return {
    get latest() {
      return seen[seen.length - 1]
    },
    rerender: async (callback: () => void) => {
      await act(async () => {
        root.render(element(callback))
      })
    },
    advance: async (ms: number) => {
      await act(async () => {
        jest.advanceTimersByTime(ms)
      })
    },
    reset: async () => {
      await act(async () => {
        seen[seen.length - 1].resetCountdown()
      })
    },
  }
}

describe('useErrorCountdown', () => {
  test('fires the completion callback exactly once when the countdown reaches 0', async () => {
    const calls: string[] = []
    const probe = await mountCountdown(3, () => calls.push('complete'))

    expect(probe.latest.countdown).toBe(3)
    await probe.advance(1000)
    expect(probe.latest.countdown).toBe(2)
    await probe.advance(2000)

    expect(probe.latest.countdown).toBe(0)
    expect(calls).toEqual(['complete'])

    // Extra time must not fire it again (the interval is cleared, and the
    // completion effect is pinned to one fire per countdown).
    await probe.advance(5000)
    expect(probe.latest.countdown).toBe(0)
    expect(calls).toEqual(['complete'])
  })

  test('changing the callback identity does not restart the countdown', async () => {
    const firstCalls: string[] = []
    const secondCalls: string[] = []
    const probe = await mountCountdown(3, () => firstCalls.push('first'))

    // One tick in, then hand React a brand-new callback function.
    await probe.advance(1500)
    expect(probe.latest.countdown).toBe(2)
    await probe.rerender(() => secondCalls.push('second'))

    // Ticks stay on the original schedule (2000, 3000). If the interval had
    // been recreated at t=1500 it would tick at 2500 and 3500, leaving the
    // countdown at 1 here.
    await probe.advance(1500)
    expect(probe.latest.countdown).toBe(0)
    expect(secondCalls).toEqual(['second'])
    expect(firstCalls).toEqual([])
  })

  test('resetCountdown restarts the countdown, and re-arms the completion', async () => {
    const calls: number[] = []
    const probe = await mountCountdown(3, () => calls.push(1))

    // Restart mid-countdown: back to 3, so 2 more seconds are not enough.
    await probe.advance(1000)
    expect(probe.latest.countdown).toBe(2)
    await probe.reset()
    expect(probe.latest.countdown).toBe(3)
    await probe.advance(2000)
    expect(probe.latest.countdown).toBe(1)
    expect(calls).toHaveLength(0)
    await probe.advance(1000)
    expect(probe.latest.countdown).toBe(0)
    expect(calls).toHaveLength(1)

    // Restart after completion: the callback fires for the next countdown too.
    await probe.reset()
    expect(probe.latest.countdown).toBe(3)
    await probe.advance(3000)
    expect(probe.latest.countdown).toBe(0)
    expect(calls).toHaveLength(2)
  })
})
