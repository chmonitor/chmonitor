import { appName, gitConfig, marketingUrl, siteUrl } from './shared'

// Pure builders for page <title>, robots and JSON-LD. No framework imports so
// they are unit-testable with plain `bun test`.

export const ROBOTS_INDEX =
  'index, follow, max-snippet:-1, max-image-preview:large'

export type JsonLd = Record<string, unknown>

export type FaqItem = { question: string; answer: string }

export type SeoFields = {
  seoTitle?: string
  lastModified?: string
  updated?: string
}

const FAQ_ANSWER_MAX = 500

// Reads the optional `seoTitle` / `lastModified` / `updated` frontmatter keys.
// Tolerates them being absent from the collection schema (typed as `object`).
export function readSeoFields(data: object): SeoFields {
  const raw = data as Record<string, unknown>
  return {
    seoTitle: nonEmptyString(raw.seoTitle),
    lastModified: isoDate(raw.lastModified),
    updated: isoDate(raw.updated),
  }
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function isoDate(value: unknown): string | undefined {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value.toISOString()
  }
  return nonEmptyString(value)
}

// `<title>` and `og:title`. The og title never carries the site suffix.
export function pageTitles(
  title: string,
  seoTitle?: string
): { title: string; ogTitle: string } {
  if (seoTitle) {
    return { title: `${seoTitle} | ${appName}`, ogTitle: seoTitle }
  }
  return { title: `${title} | ${appName} docs`, ogTitle: title }
}

// Top-level content folder (guide/operate/reference) as a human label.
export function sectionLabel(slug?: string): string | undefined {
  if (!slug) return undefined
  return slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, ' ')
}

// Serialises JSON-LD for an inline <script>. "<" is escaped so the payload can
// never close the script element ("</script>") or open a comment.
export function jsonLdScript(data: JsonLd | JsonLd[]): {
  type: string
  children: string
} {
  return {
    type: 'application/ld+json',
    children: JSON.stringify(data).replace(/</g, '\\u003c'),
  }
}

export function buildOrganization(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${marketingUrl}/#organization`,
    name: appName,
    url: marketingUrl,
    logo: `${siteUrl}/brand/logo.svg`,
    sameAs: [`https://github.com/${gitConfig.user}/${gitConfig.repo}`],
  }
}

// No SearchAction: the docs site has no search results page with a query
// parameter (/api/search returns JSON, not a page), so there is no valid
// urlTemplate to advertise.
export function buildWebSite(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${siteUrl}/#website`,
    name: `${appName} docs`,
    url: siteUrl,
    inLanguage: 'en',
    publisher: { '@id': `${marketingUrl}/#organization` },
  }
}

export function buildSoftwareApplication(description: string): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: appName,
    description,
    url: marketingUrl,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Linux, macOS, Windows',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@id': `${marketingUrl}/#organization` },
  }
}

export function buildHomeJsonLd(description: string): JsonLd[] {
  return [
    buildWebSite(),
    buildOrganization(),
    buildSoftwareApplication(description),
  ]
}

// `hasPage` tells whether a docs page exists for a path prefix. A crumb whose
// prefix has no page keeps its name and position but gets no `item`, so the
// breadcrumb never links to a 404. Google accepts a missing `item` on
// non-final crumbs only.
export function buildBreadcrumbList(
  slugs: string[],
  title: string,
  hasPage: (slugs: string[]) => boolean
): JsonLd {
  const items: JsonLd[] = [
    {
      '@type': 'ListItem',
      position: 1,
      name: `${appName} docs`,
      item: siteUrl,
    },
  ]
  slugs.forEach((slug, i) => {
    const last = i === slugs.length - 1
    const prefix = slugs.slice(0, i + 1)
    items.push({
      '@type': 'ListItem',
      position: i + 2,
      name: last ? title : (sectionLabel(slug) ?? slug),
      ...(hasPage(prefix) ? { item: `${siteUrl}/${prefix.join('/')}` } : {}),
    })
  })
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items,
  }
}

// Publisher, author and isPartOf are inline nodes, not `@id` references. The
// `@id` nodes exist only on the home page, so a doc page's references would
// not resolve for a validator.
export function buildTechArticle(args: {
  title: string
  description?: string
  url: string
  imageUrl?: string
  dateModified?: string
}): JsonLd {
  const { title, description, url, imageUrl, dateModified } = args
  const project = { '@type': 'Organization', name: appName, url: marketingUrl }
  return {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: title,
    ...(description ? { description } : {}),
    url,
    mainEntityOfPage: url,
    inLanguage: 'en',
    ...(dateModified ? { dateModified } : {}),
    ...(imageUrl ? { image: imageUrl } : {}),
    author: project,
    isPartOf: { '@type': 'WebSite', name: `${appName} docs`, url: siteUrl },
    publisher: project,
  }
}

export function buildFaqPage(items: FaqItem[]): JsonLd | undefined {
  if (items.length < 2) return undefined
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  }
}

export function buildDocJsonLd(args: {
  slugs: string[]
  title: string
  description?: string
  url: string
  imageUrl?: string
  dateModified?: string
  faq?: FaqItem[]
  hasPage: (slugs: string[]) => boolean
}): JsonLd[] {
  const faq = buildFaqPage(args.faq ?? [])
  return [
    buildTechArticle(args),
    buildBreadcrumbList(args.slugs, args.title, args.hasPage),
    ...(faq ? [faq] : []),
  ]
}

// Markdown -> plain text for FAQ answers and question names.
export function stripMarkdown(text: string): string {
  return text
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<\/?[A-Za-z][^>]*>/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[\s(])[*_]([^*_\n]+)[*_](?=[\s).,;:!?]|$)/g, '$1$2')
    .replace(/^\s{0,3}(?:[-*+]|\d+[.)])\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function capAnswer(text: string): string {
  if (text.length <= FAQ_ANSWER_MAX) return text
  const cut = text.slice(0, FAQ_ANSWER_MAX)
  const sentence = Math.max(
    cut.lastIndexOf('. '),
    cut.lastIndexOf('! '),
    cut.lastIndexOf('? ')
  )
  if (sentence >= FAQ_ANSWER_MAX / 2) return cut.slice(0, sentence + 1)
  const word = cut.lastIndexOf(' ')
  return `${cut.slice(0, word > 0 ? word : FAQ_ANSWER_MAX).replace(/[.,;:]$/, '')}...`
}

const FAQ_HEADING = /\b(FAQ|questions)\b/i

// Extracts Q&A pairs from processed markdown. Contract: an H2 matching
// /\b(FAQ|questions)\b/i holds H3s ending in "?"; each answer is the text up
// to the next heading. Headings and text inside code fences are ignored.
export function extractFaq(markdown: string): FaqItem[] {
  const items: FaqItem[] = []
  let inFence = false
  let fenceMarker = ''
  let inFaq = false
  let question: string | undefined
  let answer: string[] = []

  const flush = () => {
    if (question) {
      const text = capAnswer(stripMarkdown(answer.join('\n')))
      if (text) items.push({ question, answer: text })
    }
    question = undefined
    answer = []
  }

  for (const line of markdown.split(/\r?\n/)) {
    const fence = /^\s*(`{3,}|~{3,})/.exec(line)
    if (fence) {
      if (!inFence) {
        inFence = true
        fenceMarker = fence[1][0]
      } else if (fence[1][0] === fenceMarker) {
        inFence = false
      }
      continue
    }
    if (inFence) continue

    const heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line)
    if (heading) {
      const level = heading[1].length
      const text = stripMarkdown(
        heading[2].replace(/\s*(?:\{#[^}]*\}|\[#[^\]]*\])\s*$/, '')
      )
      flush()
      if (level <= 2) {
        inFaq = level === 2 && FAQ_HEADING.test(text)
      } else if (inFaq && level === 3 && text.endsWith('?')) {
        question = text
      }
      continue
    }
    if (question) answer.push(line)
  }
  flush()
  return items
}
