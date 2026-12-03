import { markdownRedirectTarget } from './markdown-negotiation'
import { describe, expect, test } from 'bun:test'

const pages = new Set(['', 'guide/getting-started'])
const exists = (slugs: string[]) => pages.has(slugs.join('/'))

const get = (
  path: string,
  accept: string | null = 'text/markdown',
  method = 'GET'
) =>
  new Request(`https://docs.chmonitor.dev${path}`, {
    method,
    headers: accept ? { Accept: accept } : {},
  })

describe('markdownRedirectTarget', () => {
  test('existing page redirects to its .md twin', () => {
    expect(markdownRedirectTarget(get('/guide/getting-started'), exists)).toBe(
      '/guide/getting-started.md'
    )
  })

  test('home redirects to /index.md', () => {
    expect(markdownRedirectTarget(get('/'), exists)).toBe('/index.md')
  })

  test('unknown page falls through instead of redirecting', () => {
    expect(markdownRedirectTarget(get('/nonexistent-page'), exists)).toBeNull()
  })

  test('plain HTML requests are not negotiated', () => {
    expect(markdownRedirectTarget(get('/', 'text/html'), exists)).toBeNull()
    expect(markdownRedirectTarget(get('/', null), exists)).toBeNull()
  })

  test('assets, api and non-GET requests are skipped', () => {
    expect(markdownRedirectTarget(get('/api/search'), exists)).toBeNull()
    expect(markdownRedirectTarget(get('/llms.txt'), exists)).toBeNull()
    expect(
      markdownRedirectTarget(get('/', 'text/markdown', 'POST'), exists)
    ).toBeNull()
  })
})
