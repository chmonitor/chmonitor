import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const toml = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'wrangler.toml'),
  'utf8'
)

describe('docs wrangler assets', () => {
  test('does not run the Worker before hashed CSS/JS under /assets', () => {
    expect(toml).not.toMatch(/^\s*run_worker_first\s*=\s*true\s*$/m)
    expect(toml).toContain('"/api/*"')
    expect(toml).toContain('!/assets/*')
    expect(toml).toContain('!/brand/*')
  })

  test('runs the Worker first for /robots.txt so preview hosts can disallow', () => {
    const rules = /run_worker_first\s*=\s*\[([\s\S]*?)\]/.exec(toml)?.[1] ?? ''
    expect(rules).toMatch(/^\s*"\/robots\.txt",?\s*$/m)
    expect(rules).not.toContain('!/robots.txt')
  })

  test('keeps prerendered pages on Workers Assets (no catch-all Worker rule)', () => {
    const rules = /run_worker_first\s*=\s*\[([\s\S]*?)\]/.exec(toml)?.[1] ?? ''
    expect(rules).not.toMatch(/"\/\*"/)
  })
})

const publicFile = (name: string) =>
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'public', name),
    'utf8'
  )

describe('docs static headers', () => {
  const headers = publicFile('_headers')

  test('caches the hashed /assets bundle forever and drops the Astro rules', () => {
    expect(headers).toMatch(
      /^\/assets\/\*\n\s+Cache-Control: public, max-age=31536000, immutable$/m
    )
    expect(headers).not.toMatch(/_astro|pagefind/)
  })

  test('unhashed fonts and brand files never get immutable', () => {
    for (const path of ['/fonts/*', '/brand/*', '/og/*']) {
      const block = new RegExp(
        `^${path.replace('*', '\\*')}\\n\\s+(.+)$`,
        'm'
      ).exec(headers)
      expect(block?.[1]).toBeDefined()
      expect(block?.[1]).not.toContain('immutable')
    }
  })
})

describe('docs robots.txt', () => {
  const robots = publicFile('robots.txt')

  test('allows everything except /api/ and keeps the sitemap', () => {
    expect(robots).toMatch(/User-agent: \*\nAllow: \/\nDisallow: \/api\/\n/)
    expect(robots).not.toMatch(/Disallow: \/og/)
    expect(robots).toContain('Sitemap: https://docs.chmonitor.dev/sitemap.xml')
  })

  test('every named AI crawler group also blocks /api/', () => {
    const group = robots
      .split(/\n\n/)
      .find((block) => block.includes('User-agent: GPTBot'))
    expect(group).toContain('Allow: /\n')
    expect(group).toContain('Disallow: /api/')
  })

  test('names the AI search and training crawlers explicitly', () => {
    for (const bot of [
      'GPTBot',
      'OAI-SearchBot',
      'ChatGPT-User',
      'ClaudeBot',
      'Claude-User',
      'Claude-SearchBot',
      'PerplexityBot',
      'Perplexity-User',
      'Google-Extended',
      'Applebot-Extended',
    ])
      expect(robots).toContain(`User-agent: ${bot}`)
  })
})
