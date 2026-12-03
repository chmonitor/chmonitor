import {
  absoluteDocUrl,
  buildLlmsTxt,
  buildSitemapXml,
  formatLlmText,
  markdownHeaders,
  markdownUrl,
  negotiatesOnAccept,
  sectionOf,
  stripMdxComponents,
  toCrawlerPage,
  toDateOnly,
} from './crawler-index'
import { describe, expect, test } from 'bun:test'

const pages = [
  {
    url: '/',
    title: 'Introduction',
    description: 'What chmonitor is.',
  },
  {
    url: '/guide/guides/clickhouse-grant-syntax',
    title: 'GRANT syntax',
    description: 'CREATE vs CREATE TABLE.',
    lastmod: '2026-11-02',
  },
  {
    url: '/guide/getting-started',
    title: 'Getting started',
    description: 'Run chmonitor in five minutes.',
  },
  {
    url: '/operate/deploy/docker',
    title: 'Docker',
    description: 'Compose deploy.',
  },
  {
    url: '/reference/faq',
    title: 'FAQ',
    description: 'Common questions.',
  },
]

describe('crawler-index', () => {
  test('sitemap lists origin and every HTML page', () => {
    const xml = buildSitemapXml(pages)
    expect(xml).toContain('<loc>https://docs.chmonitor.dev</loc>')
    expect(xml).toContain(
      '<loc>https://docs.chmonitor.dev/guide/guides/clickhouse-grant-syntax</loc>'
    )
    expect(xml).not.toContain('.md</loc>')
  })

  test('sitemap has lastmod only when known and never priority/changefreq', () => {
    const xml = buildSitemapXml(pages)
    expect(xml).toContain(
      '<loc>https://docs.chmonitor.dev/guide/guides/clickhouse-grant-syntax</loc><lastmod>2026-11-02</lastmod>'
    )
    expect(xml.match(/<lastmod>/g)).toHaveLength(1)
    expect(xml).not.toMatch(/priority|changefreq/)
  })

  test('toCrawlerPage prefers lastModified, falls back to updated, else omits', () => {
    const base = { url: '/a', data: { title: 'A' } }
    expect(
      toCrawlerPage({
        ...base,
        data: {
          ...base.data,
          lastModified: '2026-10-05T10:00:00+07:00',
          updated: '2025-01-01',
        },
      }).lastmod
    ).toBe('2026-10-05')
    expect(
      toCrawlerPage({ ...base, data: { ...base.data, updated: '2025-01-01' } })
        .lastmod
    ).toBe('2025-01-01')
    expect(toCrawlerPage(base).lastmod).toBeUndefined()
    expect(toDateOnly('not a date')).toBeUndefined()
    expect(toDateOnly(new Date('2026-03-04T00:00:00Z'))).toBe('2026-03-04')
  })

  test('llms.txt follows llmstxt.org: H1, blockquote, start here, optional last', () => {
    const txt = buildLlmsTxt(pages)
    const lines = txt.split('\n')
    expect(lines[0]).toBe('# chmonitor documentation')
    expect(lines[2].startsWith('> ')).toBe(true)
    expect(txt).toContain('## Start here')
    expect(txt).toContain('## Guide')
    expect(txt).toContain('## Deploy & operate')
    expect(txt).toContain('https://chmonitor.dev/llms.txt')
    // every item links the absolute .md URL; no non-standard sub-bullets
    expect(txt).toContain(
      '- [GRANT syntax](https://docs.chmonitor.dev/guide/guides/clickhouse-grant-syntax.md): CREATE vs CREATE TABLE.'
    )
    expect(txt).toContain('(https://docs.chmonitor.dev/index.md)')
    expect(txt).not.toContain('  - markdown:')
    const headings = lines.filter((l) => l.startsWith('## '))
    expect(headings[0]).toBe('## Start here')
    expect(headings.at(-1)).toBe('## Optional')
    expect(txt.slice(txt.indexOf('## Optional'))).toContain('/llms-full.txt')
    expect(txt.slice(txt.indexOf('## Optional'))).toContain('/sitemap.xml')
  })

  test('start-here pages are listed once, in start order, and only if present', () => {
    const txt = buildLlmsTxt(pages)
    const start = txt.slice(
      txt.indexOf('## Start here'),
      txt.indexOf('## Guide')
    )
    expect(start.indexOf('getting-started.md')).toBeLessThan(
      start.indexOf('faq.md')
    )
    expect(txt.match(/\]\([^)]*getting-started\.md\)/g)).toHaveLength(1)
    expect(start).not.toContain('mcp-server')
  })

  test('url helpers', () => {
    expect(absoluteDocUrl('/guide')).toBe('https://docs.chmonitor.dev/guide')
    expect(markdownUrl('/')).toBe('https://docs.chmonitor.dev/index.md')
    expect(sectionOf('/operate/deploy')).toBe('Deploy & operate')
    expect(sectionOf('/')).toBe('Guide')
  })

  test('llms-full page block has title, absolute source and description', () => {
    const text = formatLlmText(
      {
        url: '/guide/features',
        title: 'Features',
        description: 'What it does.',
      },
      '\nBody text.\n'
    )
    expect(text).toBe(
      '# Features\n\nSource: https://docs.chmonitor.dev/guide/features\n\n> What it does.\n\nBody text.'
    )
  })

  test('MDX components become plain markdown, code fences are untouched', () => {
    const input = [
      '<Callout type="warn" title="Careful">',
      'Do not do this.',
      '</Callout>',
      '',
      '<Cards>',
      '<Card title="Docker" href="/operate/deploy/docker" description="Compose." />',
      '</Cards>',
      '',
      '<Accordions type="multiple">',
      '<Accordion title="Is it free?">',
      'Yes.',
      '</Accordion>',
      '</Accordions>',
      '',
      '```tsx',
      '<Callout>keep me</Callout>',
      '```',
    ].join('\n')
    const out = stripMdxComponents(input)
    expect(out.split('```')[0]).not.toMatch(/<\/?[A-Z]/)
    expect(out).toContain('**Careful**')
    expect(out).toContain('Do not do this.')
    expect(out).toContain('- [Docker](/operate/deploy/docker): Compose.')
    expect(out).toContain('#### Is it free?')
    expect(out).toContain('<Callout>keep me</Callout>')
  })

  test('markdown responses are noindex, point at the HTML canonical, and vary on Accept', () => {
    const h = markdownHeaders('/guide/getting-started')
    expect(h['X-Robots-Tag']).toBe('noindex')
    expect(h.Link).toBe(
      '<https://docs.chmonitor.dev/guide/getting-started>; rel="canonical"'
    )
    expect(h.Vary).toBe('Accept')
  })

  test('only page paths negotiate on Accept', () => {
    expect(negotiatesOnAccept('/guide/getting-started')).toBe(true)
    expect(negotiatesOnAccept('/')).toBe(true)
    for (const p of [
      '/api/search',
      '/og/docs/x/image.webp',
      '/a.md',
      '/llms.txt',
      '/assets/a.css',
    ])
      expect(negotiatesOnAccept(p)).toBe(false)
  })
})
