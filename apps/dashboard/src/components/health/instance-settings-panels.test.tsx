/**
 * In cloud the instance alert settings panels are read-only: they show the
 * operator's value, say who sets it, and offer no Save (#4446).
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import type { ReactNode } from 'react'

import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

beforeAll(() => GlobalRegistrator.register())
afterAll(() => GlobalRegistrator.unregister())

let editable = false
const limits = {
  maxPerDestination: 25,
  backoffMaxMinutes: 1440,
  backoffExplicit: false,
}
const realApiFetch = { ...(await import('@/lib/swr/api-fetch')) }
mock.module('@/lib/swr/api-fetch', () => ({
  ...realApiFetch,
  apiFetch: async (url: string) =>
    Response.json(
      url.includes('notification-limits')
        ? {
            saved: { maxPerDestination: null, backoffMaxMinutes: null },
            inherited: limits,
            effective: limits,
            editable,
          }
        : url.includes('alert-digest')
          ? { enabled: true, windowMinutes: 15, hasRow: false, editable }
          : { level: 'Error', source: 'env', hasRow: false, editable }
    ),
}))
afterAll(() => {
  mock.module('@/lib/swr/api-fetch', () => ({ ...realApiFetch }))
})

async function mount(element: ReactNode) {
  const { act } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const client = new QueryClient()
  await act(async () =>
    root.render(
      <QueryClientProvider client={client}>{element}</QueryClientProvider>
    )
  )
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  return {
    text: () => container.textContent ?? '',
    saveButtons: () =>
      Array.from(container.querySelectorAll('button')).filter(
        (b) => b.textContent === 'Save'
      ).length,
    operatorNotice: () =>
      container.querySelector('[data-operator-managed]') !== null,
    unmount: async () => {
      await act(async () => root.unmount())
      client.clear()
      container.remove()
    },
  }
}

describe('instance alert settings panels', () => {
  test('they are read-only when not editable', async () => {
    editable = false
    const { DigestSettingsPanel } = await import('./digest-settings-panel')
    const { LogAlertLevelPanel } = await import('./log-alert-level-panel')
    const { NotificationLimitsPanel } = await import(
      './notification-limits-panel'
    )
    for (const panel of [
      <DigestSettingsPanel />,
      <LogAlertLevelPanel />,
      <NotificationLimitsPanel />,
    ]) {
      const view = await mount(panel)
      expect(view.operatorNotice()).toBe(true)
      expect(view.text()).toContain('Set by the operator')
      expect(view.saveButtons()).toBe(0)
      await view.unmount()
    }
  })

  test('they keep Save when editable', async () => {
    editable = true
    const { DigestSettingsPanel } = await import('./digest-settings-panel')
    const { LogAlertLevelPanel } = await import('./log-alert-level-panel')
    const { NotificationLimitsPanel } = await import(
      './notification-limits-panel'
    )
    for (const panel of [
      <DigestSettingsPanel />,
      <LogAlertLevelPanel />,
      <NotificationLimitsPanel />,
    ]) {
      const view = await mount(panel)
      expect(view.operatorNotice()).toBe(false)
      expect(view.saveButtons()).toBe(1)
      await view.unmount()
    }
  })
})
