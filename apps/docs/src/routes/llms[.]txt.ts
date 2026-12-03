import { createFileRoute } from '@tanstack/react-router'

import { buildLlmsTxt, toCrawlerPage } from '@/lib/crawler-index'
import { source } from '@/lib/source'

// /llms.txt — start-here pages plus every documentation page (title, .md URL,
// description). Follows the llms.txt convention: https://llmstxt.org
export const Route = createFileRoute('/llms.txt')({
  server: {
    handlers: {
      GET() {
        const pages = source.getPages().map(toCrawlerPage)
        return new Response(buildLlmsTxt(pages), {
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
      },
    },
  },
})
