/**
 * A slot list can change values without changing length: lag grows, a slot
 * goes inactive, WAL moves from reserved to unreserved. The table used to
 * dedupe on `slots.length`, so every one of those updates was dropped until a
 * slot was added or removed. This pins the fix: same slot count, changed
 * values, rows update.
 */
import type { ReactElement } from 'react'
import type { SlotInfo } from '@/lib/peerdb/types'

import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  mock,
  test,
} from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

let slotData: SlotInfo[] = []
mock.module('@/lib/swr', () => ({
  usePeerDB: () => ({ data: { slotData } }),
}))
mock.module('@/components/ui/app-link', () => ({
  AppLink: ({ href, children }: { href: string; children?: unknown }) => (
    <a href={href}>{children as never}</a>
  ),
}))

const { SlotHealthTable } = await import('./slot-health-table')

beforeAll(() => {
  GlobalRegistrator.register()
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
})

afterAll(async () => {
  await GlobalRegistrator.unregister()
  mock.restore()
})

afterEach(() => {
  slotData = []
  document.body.replaceChildren()
})

async function renderInto(node: ReactElement) {
  const { act } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)

  await act(async () => {
    root.render(node)
  })

  return { container, root, act }
}

describe('SlotHealthTable', () => {
  test('updates lag, active and WAL status when the slot count is unchanged', async () => {
    slotData = [
      { slotName: 'slot_a', active: true, lagInMb: 16, walStatus: 'reserved' },
    ]
    const { container, root, act } = await renderInto(
      <SlotHealthTable peers={[{ name: 'pg1', type: 'POSTGRES' }]} />
    )
    expect(container.textContent).toContain('16.0 MiB')
    expect(container.textContent).toContain('active')
    expect(container.textContent).toContain('reserved')

    // Same length, different values: the three fields the table renders.
    slotData = [
      {
        slotName: 'slot_a',
        active: false,
        lagInMb: 64,
        walStatus: 'unreserved',
      },
    ]
    await act(async () => {
      root.render(
        <SlotHealthTable peers={[{ name: 'pg1', type: 'POSTGRES' }]} />
      )
    })

    expect(container.textContent).toContain('64.0 MiB')
    expect(container.textContent).toContain('inactive')
    expect(container.textContent).toContain('unreserved')
    expect(container.textContent).not.toContain('16.0 MiB')
  })
})
