/**
 * #4456 - the notification limits panel must never turn unparseable input or a
 * failed load into a `null` save that clears the saved limits. Rendered against
 * the REAL `FeaturePermissionsProvider` and React Query with `fetch` stubbed,
 * so the capability travels `/api/v1/config` -> `useHealthStoreAvailability`.
 */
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

mock.module('sonner', () => ({
  toast: { success: () => {}, error: () => {} },
}))

let limitsStatus = 200
let limitsBody: unknown = {}
let putBodies: unknown[] = []

const realFetch = globalThis.fetch

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const CONFIG = {
  authProvider: 'none',
  principal: 'anonymous',
  features: {},
  capabilities: {
    read: true,
    write: true,
    health: { backend: 'd1', maintenanceWindowsBackend: 'd1' },
  },
}

const INHERITED = {
  maxPerDestination: 25,
  backoffMaxMinutes: 1440,
  backoffExplicit: true,
}

function limitsAnswer(
  saved: {
    maxPerDestination: number | null
    backoffMaxMinutes: number | null
  } = {
    maxPerDestination: 25,
    backoffMaxMinutes: 1440,
  }
) {
  return {
    success: true,
    saved,
    inherited: INHERITED,
    effective: INHERITED,
    editable: true,
  }
}

beforeAll(() => {
  GlobalRegistrator.register()
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input)
    if (url.includes('/api/v1/config')) return json(CONFIG)
    if (url.includes('/api/v1/health/notification-limits')) {
      if (init?.method === 'PUT') {
        const body = JSON.parse(String(init.body))
        putBodies.push(body)
        return json({ success: true, saved: body })
      }
      return json(limitsBody, limitsStatus)
    }
    return json({})
  }) as typeof fetch
})

afterAll(async () => {
  globalThis.fetch = realFetch
  await GlobalRegistrator.unregister()
  mock.restore()
})

afterEach(() => {
  document.body.replaceChildren()
  limitsStatus = 200
  limitsBody = limitsAnswer()
  putBodies = []
})

async function flush() {
  const { act } = await import('react')
  for (let i = 0; i < 5; i++)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
}

async function renderPanel() {
  const { act, createElement } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const { QueryClient, QueryClientProvider } = await import(
    '@tanstack/react-query'
  )
  const { FeaturePermissionsProvider } = await import(
    '@/lib/feature-permissions/context'
  )
  const { NotificationLimitsPanel } = await import(
    './notification-limits-panel'
  )

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(
          FeaturePermissionsProvider,
          null,
          createElement(NotificationLimitsPanel)
        )
      )
    )
  })
  await flush()
  return container
}

function nativeValueSetter(input: HTMLInputElement): (value: string) => void {
  // Start at the prototype: React installs its own value tracker on the
  // instance, and going through it would hide the change from onChange.
  let proto: object | null = Object.getPrototypeOf(input)
  while (proto) {
    const descriptor = Object.getOwnPropertyDescriptor(proto, 'value')
    if (descriptor?.set) return descriptor.set.bind(input)
    proto = Object.getPrototypeOf(proto)
  }
  throw new Error('no value setter on input')
}

async function type(container: HTMLElement, id: string, value: string) {
  const { act } = await import('react')
  const input = container.querySelector(`#${id}`) as HTMLInputElement
  const setValue = nativeValueSetter(input)
  await act(async () => {
    setValue(value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await flush()
}

function inputValue(container: HTMLElement, id: string): string {
  return (container.querySelector(`#${id}`) as HTMLInputElement).value
}

function saveButton(container: HTMLElement): HTMLButtonElement {
  const button = [...container.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === 'Save'
  )
  if (!button) throw new Error('Save button not found')
  return button as HTMLButtonElement
}

async function clickSave(container: HTMLElement) {
  saveButton(container).click()
  await flush()
}

describe('notification limits panel', () => {
  test('a partial number never clears a saved limit', async () => {
    limitsBody = limitsAnswer()
    const container = await renderPanel()
    expect(inputValue(container, 'alert-max-per-destination')).toBe('25')

    await type(container, 'alert-max-per-destination', '1e')

    expect(saveButton(container).disabled).toBe(true)
    expect(
      container.querySelector(
        '[data-limit-field-error="alert-max-per-destination"]'
      )?.textContent
    ).toContain('Enter a number')
    await clickSave(container)
    expect(putBodies).toEqual([])
  })

  test('a failed load disables Save and shows the error', async () => {
    limitsStatus = 500
    limitsBody = { success: false, error: { message: 'limits read exploded' } }
    const container = await renderPanel()

    expect(saveButton(container).disabled).toBe(true)
    expect(
      container.querySelector('[data-limits-load-error]')?.textContent
    ).toContain('limits read exploded')
    await clickSave(container)
    expect(putBodies).toEqual([])
  })

  test('a 501 load shows the not-configured notice and keeps Save disabled', async () => {
    limitsStatus = 501
    limitsBody = {
      success: false,
      error: { message: 'No alert state backend configured.' },
    }
    const container = await renderPanel()

    expect(saveButton(container).disabled).toBe(true)
    expect(
      container.querySelector('[data-health-store="unavailable"]')
    ).not.toBeNull()
    expect(container.textContent).toContain('Not available on this deployment')
    expect(container.querySelector('[data-limits-load-error]')).toBeNull()
  })

  test('an explicit clear still clears the saved limit', async () => {
    limitsBody = limitsAnswer()
    const container = await renderPanel()

    await type(container, 'alert-max-per-destination', '')

    expect(saveButton(container).disabled).toBe(false)
    await clickSave(container)
    expect(putBodies).toEqual([
      { maxPerDestination: null, backoffMaxMinutes: 1440 },
    ])
  })

  test('an untouched field keeps its saved value', async () => {
    limitsBody = limitsAnswer()
    const container = await renderPanel()

    await clickSave(container)

    expect(putBodies).toEqual([
      { maxPerDestination: 25, backoffMaxMinutes: 1440 },
    ])
  })
})
