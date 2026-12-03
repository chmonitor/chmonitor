import { createFileRoute } from '@tanstack/react-router'

import { markdownHeaders } from '@/lib/crawler-index'
import { getLLMText, markdownPathToSlugs, source } from '@/lib/source'

// Raw markdown endpoint: /{slug}.md
// Returns the source markdown for any doc page — useful for LLMs and tooling.
// Example: /getting-started.md  →  raw text of the Getting Started page.
// Marked noindex so the twin never competes with the HTML page in search; the
// canonical Link header points crawlers back at the HTML URL.
export const Route = createFileRoute('/{$}.md')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const slugs = markdownPathToSlugs(params._splat?.split('/') ?? [])
        const page = source.getPage(slugs)
        if (!page) {
          return new Response('Not found\n', {
            status: 404,
            headers: {
              'Content-Type': 'text/plain; charset=utf-8',
              'X-Robots-Tag': 'noindex',
              Vary: 'Accept',
            },
          })
        }

        return new Response(await getLLMText(page), {
          headers: markdownHeaders(page.url),
        })
      },
    },
  },
})
