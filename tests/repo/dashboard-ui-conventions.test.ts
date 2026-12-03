import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SRC = fileURLToPath(new URL('../../apps/dashboard/src/', import.meta.url))

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.tsx$/.test(name) && !/\.test\.tsx$/.test(name)) out.push(p)
  }
  return out
}

const read = (rel: string) => readFileSync(join(SRC, rel), 'utf8')

describe('Base UI open state', () => {
  test('components do not style Radix data-state=open|closed (Base UI emits data-open/data-closed/data-popup-open)', () => {
    const offenders = walk(join(SRC, 'components'))
      .filter((f) => !f.includes('/components/ui/'))
      // Third-party assistant-ui modal is genuinely Radix.
      .filter((f) => !f.endsWith('/assistant-ui/assistant-modal.tsx'))
      .filter((f) =>
        /data-\[state=(open|closed)\]/.test(readFileSync(f, 'utf8'))
      )
      .map((f) => f.slice(SRC.length))
    expect(offenders).toEqual([])
  }, 60_000)
})

describe('touch is not hover', () => {
  test.each([
    'components/navigation/nav-main/hidden-page-rows.tsx',
    'components/explorer/explorer-breadcrumb.tsx',
  ])('%s never hides an action with a bare opacity-0', (rel) => {
    const src = read(rel)
    expect(src).toMatch(/pointer-fine:opacity-0/)
    expect(src).not.toMatch(/(^|[^:\w-])opacity-0/m)
  })
})

describe('internal links keep ?host', () => {
  test('/tables redirect forwards the current host', () => {
    expect(read('routes/(dashboard)/tables.tsx')).toMatch(/host=\$\{hostId\}/)
  })

  test.each([
    'components/nav-user/index.tsx',
    'components/nav-user/clerk-nav.tsx',
  ])('%s About is a host-aware link, not a full reload', (rel) => {
    const src = read(rel)
    expect(src).not.toContain("window.location.href = '/about'")
    expect(src).toMatch(/<HostPrefixedLink\s+href="\/about"/)
  })

  test('agent settings sidebar links use HostPrefixedLink', () => {
    const src = read(
      'components/agents/welcome/settings-sidebar/agent-settings-sidebar.tsx'
    )
    expect(src).not.toContain('<AppLink')
    expect(src).toContain('<HostPrefixedLink')
  })
})
