import {
  buildBreadcrumbList,
  buildDocJsonLd,
  buildFaqPage,
  buildHomeJsonLd,
  buildTechArticle,
  buildWebSite,
  extractFaq,
  jsonLdScript,
  pageTitles,
  ROBOTS_INDEX,
  readSeoFields,
  sectionLabel,
  stripMarkdown,
} from './seo'
import { describe, expect, test } from 'bun:test'

describe('pageTitles', () => {
  test('uses seoTitle with the short site suffix', () => {
    expect(pageTitles('Queries', 'ClickHouse slow query monitoring')).toEqual({
      title: 'ClickHouse slow query monitoring | chmonitor',
      ogTitle: 'ClickHouse slow query monitoring',
    })
  })

  test('falls back to title with the docs suffix', () => {
    expect(pageTitles('Queries')).toEqual({
      title: 'Queries | chmonitor docs',
      ogTitle: 'Queries',
    })
  })
})

describe('readSeoFields', () => {
  test('tolerates absent keys', () => {
    expect(readSeoFields({ title: 'x' })).toEqual({
      seoTitle: undefined,
      lastModified: undefined,
      updated: undefined,
    })
  })

  test('reads strings and normalises Date values to ISO', () => {
    const fields = readSeoFields({
      seoTitle: '  Fix too many parts ',
      lastModified: new Date('2026-11-02T10:00:00Z'),
      updated: '2026-10-01',
    })
    expect(fields).toEqual({
      seoTitle: 'Fix too many parts',
      lastModified: '2026-11-02T10:00:00.000Z',
      updated: '2026-10-01',
    })
  })

  test('ignores blank strings and invalid dates', () => {
    const fields = readSeoFields({
      seoTitle: '   ',
      lastModified: new Date('nope'),
    })
    expect(fields.seoTitle).toBeUndefined()
    expect(fields.lastModified).toBeUndefined()
  })
})

describe('jsonLdScript', () => {
  test('escapes "<" so the payload cannot close the script tag', () => {
    const script = jsonLdScript({ name: '</script><script>alert(1)' })
    expect(script.type).toBe('application/ld+json')
    expect(script.children).not.toContain('</')
    expect(script.children).not.toContain('<')
    expect(JSON.parse(script.children).name).toBe('</script><script>alert(1)')
  })
})

describe('home builders', () => {
  test('WebSite has no SearchAction (no search results page exists)', () => {
    const site = buildWebSite()
    expect(site['@type']).toBe('WebSite')
    expect(site.url).toBe('https://docs.chmonitor.dev')
    expect(JSON.stringify(site)).not.toContain('SearchAction')
  })

  test('home emits WebSite, Organization and SoftwareApplication', () => {
    const graph = buildHomeJsonLd('desc')
    expect(graph.map((g) => g['@type'])).toEqual([
      'WebSite',
      'Organization',
      'SoftwareApplication',
    ])
    expect(graph[2].description).toBe('desc')
    expect(graph[2].offers).toMatchObject({ price: '0' })
  })
})

describe('doc builders', () => {
  test('TechArticle includes dateModified only when known', () => {
    const base = {
      title: 'Getting started',
      description: 'Run it.',
      url: 'https://docs.chmonitor.dev/guide/getting-started',
    }
    const without = buildTechArticle(base)
    expect('dateModified' in without).toBe(false)
    expect(without.inLanguage).toBe('en')
    expect(without.headline).toBe('Getting started')
    const withDate = buildTechArticle({
      ...base,
      dateModified: '2026-11-02T10:00:00.000Z',
    })
    expect(withDate.dateModified).toBe('2026-11-02T10:00:00.000Z')
  })

  test('TechArticle names author and publisher inline, not by @id', () => {
    // Doc pages must not point at the home-page @id nodes: a validator cannot
    // resolve them from a doc page. The project is spelled out in full.
    const article = buildTechArticle({
      title: 'Getting started',
      url: 'https://docs.chmonitor.dev/guide/getting-started',
    })
    const project = {
      '@type': 'Organization',
      name: 'chmonitor',
      url: 'https://chmonitor.dev',
    }
    expect(article.author).toEqual(project)
    expect(article.publisher).toEqual(project)
    expect(article.isPartOf).toEqual({
      '@type': 'WebSite',
      name: 'chmonitor docs',
      url: 'https://docs.chmonitor.dev',
    })
    expect(JSON.stringify(article)).not.toContain('"@id"')
  })

  test('sectionLabel mirrors the hero eyebrow', () => {
    expect(sectionLabel('guide')).toBe('Guide')
    expect(sectionLabel('release-notes')).toBe('Release notes')
    expect(sectionLabel()).toBeUndefined()
  })

  test('BreadcrumbList walks the slugs and ends on the page title', () => {
    const list = buildBreadcrumbList(
      ['guide', 'guides', 'too-many-parts'],
      'Too many parts',
      () => true
    )
    const items = list.itemListElement as Array<Record<string, unknown>>
    expect(items.map((i) => i.name)).toEqual([
      'chmonitor docs',
      'Guide',
      'Guides',
      'Too many parts',
    ])
    expect(items.map((i) => i.position)).toEqual([1, 2, 3, 4])
    expect(items[3].item).toBe(
      'https://docs.chmonitor.dev/guide/guides/too-many-parts'
    )
  })

  test('BreadcrumbList sets item only on prefixes that have a page', () => {
    // Real slugs from the bug report: /guide/guides has no page, only the leaf does.
    const pages = new Set(['guide/guides/too-many-parts'])
    const probed: string[][] = []
    const list = buildBreadcrumbList(
      ['guide', 'guides', 'too-many-parts'],
      'Too many parts',
      (prefix) => {
        probed.push(prefix)
        return pages.has(prefix.join('/'))
      }
    )
    const items = list.itemListElement as Array<Record<string, unknown>>
    // Non-final crumbs without a page keep name and position, but no item.
    expect(items[1]).toEqual({
      '@type': 'ListItem',
      position: 2,
      name: 'Guide',
    })
    expect(items[2]).toEqual({
      '@type': 'ListItem',
      position: 3,
      name: 'Guides',
    })
    expect('item' in items[1]).toBe(false)
    expect('item' in items[2]).toBe(false)
    expect(items[3].item).toBe(
      'https://docs.chmonitor.dev/guide/guides/too-many-parts'
    )
    // The builder asks about every prefix, not just the final page.
    expect(probed).toEqual([
      ['guide'],
      ['guide', 'guides'],
      ['guide', 'guides', 'too-many-parts'],
    ])
  })

  test('BreadcrumbList keeps item on intermediate prefixes that do have a page', () => {
    const pages = new Set(['operate', 'operate/advanced/tuning'])
    const list = buildBreadcrumbList(
      ['operate', 'advanced', 'tuning'],
      'Tuning',
      (prefix) => pages.has(prefix.join('/'))
    )
    const items = list.itemListElement as Array<Record<string, unknown>>
    expect(items[1].item).toBe('https://docs.chmonitor.dev/operate')
    expect('item' in items[2]).toBe(false)
    expect(items[3].item).toBe(
      'https://docs.chmonitor.dev/operate/advanced/tuning'
    )
  })

  test('buildDocJsonLd passes the page check through to BreadcrumbList', () => {
    const list = buildDocJsonLd({
      slugs: ['guide', 'guides', 'too-many-parts'],
      title: 'Too many parts',
      url: 'https://docs.chmonitor.dev/guide/guides/too-many-parts',
      hasPage: (prefix) => prefix.join('/') === 'guide/guides/too-many-parts',
    }).find((g) => g['@type'] === 'BreadcrumbList')
    const items = list?.itemListElement as Array<Record<string, unknown>>
    expect('item' in items[1]).toBe(false)
    expect('item' in items[2]).toBe(false)
    expect('item' in items[3]).toBe(true)
  })

  test('buildDocJsonLd adds FAQPage only with >= 2 Q&As', () => {
    const args = {
      slugs: ['reference', 'faq'],
      title: 'FAQ',
      url: 'https://docs.chmonitor.dev/reference/faq',
      hasPage: () => true,
    }
    expect(buildDocJsonLd(args).map((g) => g['@type'])).toEqual([
      'TechArticle',
      'BreadcrumbList',
    ])
    const one = [{ question: 'A?', answer: 'a' }]
    expect(buildDocJsonLd({ ...args, faq: one })).toHaveLength(2)
    const two = [...one, { question: 'B?', answer: 'b' }]
    const full = buildDocJsonLd({ ...args, faq: two })
    expect(full.map((g) => g['@type'])).toEqual([
      'TechArticle',
      'BreadcrumbList',
      'FAQPage',
    ])
  })

  test('buildFaqPage shapes Question/Answer entities', () => {
    const page = buildFaqPage([
      { question: 'Q1?', answer: 'A1' },
      { question: 'Q2?', answer: 'A2' },
    ])
    expect(page?.mainEntity).toEqual([
      {
        '@type': 'Question',
        name: 'Q1?',
        acceptedAnswer: { '@type': 'Answer', text: 'A1' },
      },
      {
        '@type': 'Question',
        name: 'Q2?',
        acceptedAnswer: { '@type': 'Answer', text: 'A2' },
      },
    ])
  })
})

test('robots directive allows long snippets and large previews', () => {
  expect(ROBOTS_INDEX).toBe(
    'index, follow, max-snippet:-1, max-image-preview:large'
  )
})

describe('stripMarkdown', () => {
  test('flattens links, code, emphasis, lists and tags', () => {
    expect(
      stripMarkdown(
        'Use **bold** and `code` with [a link](/x). <Callout>Note</Callout>\n- item one\n1. item two'
      )
    ).toBe('Use bold and code with a link. Note item one item two')
  })
})

describe('extractFaq', () => {
  test('extracts Q&As under an FAQ H2', () => {
    const md = [
      '# Title',
      'Intro text.',
      '## FAQ',
      '### Does it write to my cluster?',
      'No. It is **read-only**.',
      'See [the guide](/guide).',
      '### Which versions work?',
      'ClickHouse 23.8 and newer.',
      '## Related',
      'Other text.',
    ].join('\n')
    expect(extractFaq(md)).toEqual([
      {
        question: 'Does it write to my cluster?',
        answer: 'No. It is read-only. See the guide.',
      },
      {
        question: 'Which versions work?',
        answer: 'ClickHouse 23.8 and newer.',
      },
    ])
  })

  test('reads Fumadocs processed markdown, where headings carry a [#slug] suffix', () => {
    const md = [
      '## FAQ [#faq]',
      '### Does it write to my cluster? [#does-it-write-to-my-cluster]',
      'No.',
      '### Which versions work? [#which-versions-work]',
      'ClickHouse 23.8 and newer.',
    ].join('\n')
    expect(extractFaq(md).map((q) => q.question)).toEqual([
      'Does it write to my cluster?',
      'Which versions work?',
    ])
  })

  test('returns nothing for a page without an FAQ', () => {
    expect(extractFaq('## Install\n### Why?\nBecause.\n')).toEqual([])
  })

  test('accepts "Common questions" style H2 and ignores H3s without "?"', () => {
    const md = [
      '## Common questions',
      '### Not a question',
      'ignored answer',
      '### Is it free?',
      'Yes.',
    ].join('\n')
    expect(extractFaq(md)).toEqual([
      { question: 'Is it free?', answer: 'Yes.' },
    ])
  })

  test('ignores FAQ headings and questions inside code fences', () => {
    const md = [
      '## Setup',
      '```md',
      '## FAQ',
      '### Fake question?',
      'fake',
      '```',
      '### Real heading?',
      'not in a FAQ section',
    ].join('\n')
    expect(extractFaq(md)).toEqual([])
  })

  test('drops code fences inside an answer and ends answers at the next heading', () => {
    const md = [
      '## FAQ',
      '### How do I check?',
      'Run this:',
      '```sql',
      '### not a heading?',
      'SELECT 1',
      '```',
      'Then read the result.',
      '#### Deeper heading',
      'not part of the answer',
    ].join('\n')
    expect(extractFaq(md)).toEqual([
      {
        question: 'How do I check?',
        answer: 'Run this: Then read the result.',
      },
    ])
  })

  test('caps long answers near 500 chars on a sentence boundary', () => {
    const long = Array.from(
      { length: 40 },
      (_, i) => `Sentence number ${i}.`
    ).join(' ')
    const [item] = extractFaq(`## FAQ\n### Long?\n${long}\n`)
    expect(item.answer.length).toBeLessThanOrEqual(500)
    expect(item.answer.endsWith('.')).toBe(true)
  })

  test('skips questions with empty answers', () => {
    expect(extractFaq('## FAQ\n### Empty?\n### Filled?\nYes.\n')).toEqual([
      { question: 'Filled?', answer: 'Yes.' },
    ])
  })
})
