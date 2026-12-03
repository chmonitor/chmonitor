import { siteUrl } from './shared'

export type CrawlerPage = {
  url: string
  title?: string
  description?: string
  /** YYYY-MM-DD; omitted when the page date is unknown. */
  lastmod?: string
}

export function absoluteDocUrl(pageUrl: string, origin = siteUrl): string {
  if (pageUrl.startsWith('http')) return pageUrl
  const path = pageUrl === '/' ? '' : pageUrl
  return `${origin}${path}`
}

export function markdownUrl(pageUrl: string, origin = siteUrl): string {
  const path = pageUrl === '/' || pageUrl === '' ? '/index.md' : `${pageUrl}.md`
  return `${origin}${path}`
}

export function sectionOf(pageUrl: string): string {
  const first = pageUrl.replace(/^\//, '').split('/')[0]
  if (first === 'guide' || first === '') return 'Guide'
  if (first === 'operate') return 'Deploy & operate'
  if (first === 'reference') return 'Reference'
  return 'Docs'
}

/** Date part (YYYY-MM-DD) of an ISO string or Date; undefined when unparseable. */
export function toDateOnly(value: unknown): string | undefined {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? undefined
      : value.toISOString().slice(0, 10)
  }
  if (typeof value !== 'string') return undefined
  const text = value.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text
  const time = Date.parse(text)
  return Number.isNaN(time)
    ? undefined
    : new Date(time).toISOString().slice(0, 10)
}

/** Shape a fumadocs page for the crawler indexes. lastModified (git) wins over updated. */
export function toCrawlerPage(page: {
  url: string
  data: {
    title?: string
    description?: string
    lastModified?: unknown
    updated?: unknown
  }
}): CrawlerPage {
  return {
    url: page.url,
    title: page.data.title,
    description: page.data.description,
    lastmod:
      toDateOnly(page.data.lastModified) ?? toDateOnly(page.data.updated),
  }
}

export function buildSitemapXml(
  pages: CrawlerPage[],
  origin = siteUrl
): string {
  const entries = new Map<string, string | undefined>()
  entries.set(origin, undefined)
  for (const page of pages) {
    entries.set(absoluteDocUrl(page.url, origin), page.lastmod)
  }
  const urls = [...entries.entries()].sort(([a], [b]) => a.localeCompare(b))
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(([url, lastmod]) => {
    const mod = lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : ''
    return `  <url><loc>${escapeXml(url)}</loc>${mod}</url>`
  })
  .join('\n')}
</urlset>
`
}

// Top pages for a first-time reader or an AI assistant, in reading order.
export const START_HERE = [
  '/guide/getting-started',
  '/guide/features',
  '/reference/faq',
  '/operate/deploy',
  '/reference/environment-variables',
  '/reference/mcp-server',
  '/guide/ai-agent',
]

function llmsItem(page: CrawlerPage, origin: string): string {
  const href = markdownUrl(page.url, origin)
  const title = page.title?.trim() || absoluteDocUrl(page.url, origin)
  const desc = page.description?.trim()
  return desc ? `- [${title}](${href}): ${desc}` : `- [${title}](${href})`
}

export function buildLlmsTxt(pages: CrawlerPage[], origin = siteUrl): string {
  const sorted = [...pages].sort((a, b) => a.url.localeCompare(b.url))
  const byUrl = new Map(sorted.map((page) => [page.url, page]))
  const start = START_HERE.map((url) => byUrl.get(url)).filter(
    (page): page is CrawlerPage => page !== undefined
  )
  const startUrls = new Set(start.map((page) => page.url))

  const groups = new Map<string, CrawlerPage[]>()
  for (const page of sorted) {
    if (startUrls.has(page.url)) continue
    const section = sectionOf(page.url)
    const list = groups.get(section) ?? []
    list.push(page)
    groups.set(section, list)
  }

  const lines = [
    '# chmonitor documentation',
    '',
    '> chmonitor is a dashboard and advisor for ClickHouse. It reads system tables to show queries, merges, replication, storage and health, then recommends what to change next. It does not apply DDL itself. It runs on Docker, Kubernetes, bare metal or Cloudflare Workers, and includes an AI agent and an MCP server.',
    '',
    'Every page is also available as markdown: append `.md` to the page URL (example: `/guide/getting-started.md`).',
    '',
  ]

  if (start.length) {
    lines.push('## Start here', '')
    for (const page of start) lines.push(llmsItem(page, origin))
    lines.push('')
  }

  for (const section of ['Guide', 'Deploy & operate', 'Reference', 'Docs']) {
    const list = groups.get(section)
    if (!list?.length) continue
    lines.push(`## ${section}`, '')
    for (const page of list) lines.push(llmsItem(page, origin))
    lines.push('')
  }

  lines.push(
    '## Other chmonitor sites',
    '',
    '- [Marketing site](https://chmonitor.dev/llms.txt)',
    '- [Blog](https://blog.chmonitor.dev/llms.txt)',
    '- [Hosted dashboard](https://dash.chmonitor.dev)',
    '',
    '## Optional',
    '',
    `- [Full documentation in one file](${origin}/llms-full.txt): every page concatenated as markdown`,
    `- [XML sitemap](${origin}/sitemap.xml): every HTML page with its last modified date`,
    ''
  )

  return lines.join('\n')
}

// Docs MDX uses components whose tags can survive in the processed markdown
// (<Callout>, <Cards>, <Accordion>, ...). Convert the common ones to plain
// markdown and drop the rest so LLMs read prose, not JSX. Fenced code is left
// untouched.
const JSX_TAG = /<(\/?)([A-Z][A-Za-z0-9]*)((?:\s[^<>]*?)?)(\/?)>/g

function attr(attrs: string, name: string): string | undefined {
  const match = new RegExp(`\\b${name}=(?:"([^"]*)"|'([^']*)')`).exec(attrs)
  return match ? (match[1] ?? match[2]) : undefined
}

function convertJsx(
  _tag: string,
  closing: string,
  name: string,
  attrs: string
): string {
  if (closing) return name === 'Callout' || name === 'Accordion' ? '\n' : ''
  const title = attr(attrs, 'title')
  switch (name) {
    case 'Card': {
      const href = attr(attrs, 'href')
      const desc = attr(attrs, 'description')
      if (!title) return ''
      const head = href ? `[${title}](${href})` : title
      return `- ${head}${desc ? `: ${desc}` : ''}\n`
    }
    case 'Accordion':
      return title ? `\n#### ${title}\n\n` : ''
    case 'Callout':
    case 'Tab':
    case 'Step':
      return title ? `\n**${title}**\n\n` : ''
    default:
      return ''
  }
}

export function stripMdxComponents(markdown: string): string {
  return markdown
    .split(/(^```[\s\S]*?^```[^\n]*$)/m)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part.replace(JSX_TAG, convertJsx).replace(/\n{3,}/g, '\n\n')
    )
    .join('')
}

export function formatLlmText(
  page: { url: string; title?: string; description?: string },
  body: string,
  origin = siteUrl
): string {
  const lines = [
    `# ${page.title ?? page.url}`,
    '',
    `Source: ${absoluteDocUrl(page.url, origin)}`,
  ]
  const desc = page.description?.trim()
  if (desc) lines.push('', `> ${desc}`)
  lines.push('', stripMdxComponents(body).trim())
  return lines.join('\n')
}

/** Headers for the raw .md twin of an HTML page. */
export function markdownHeaders(
  pageUrl: string,
  origin = siteUrl
): Record<string, string> {
  return {
    'Content-Type': 'text/markdown; charset=utf-8',
    'X-Robots-Tag': 'noindex',
    Link: `<${absoluteDocUrl(pageUrl, origin)}>; rel="canonical"`,
    Vary: 'Accept',
  }
}

/** True for page paths that start.ts redirects to .md on `Accept: text/markdown`. */
export function negotiatesOnAccept(pathname: string): boolean {
  return !(
    pathname.startsWith('/api/') ||
    pathname.startsWith('/og/') ||
    pathname.endsWith('.md') ||
    pathname.includes('.')
  )
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
