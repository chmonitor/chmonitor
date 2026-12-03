import { createFileRoute } from '@tanstack/react-router'

import { buildSitemapXml, toCrawlerPage } from '@/lib/crawler-index'
import { source } from '@/lib/source'

// /sitemap.xml — every documentation HTML page, for search engine crawlers.
// <lastmod> comes from frontmatter lastModified (git) or updated; robots.txt
// points here.
export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET() {
        const pages = source.getPages().map(toCrawlerPage)
        return new Response(buildSitemapXml(pages), {
          headers: { 'Content-Type': 'application/xml; charset=utf-8' },
        })
      },
    },
  },
})
