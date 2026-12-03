import { redirect } from '@tanstack/react-router'
import {
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from '@tanstack/react-start'

import robotsTxt from '../public/robots.txt?raw'
import { docsCanonicalRedirect, isPreviewHost } from './lib/canonical-path'
import { negotiatesOnAccept } from './lib/crawler-index'
import { markdownRedirectTarget } from './lib/markdown-negotiation'
import { robotsResponse } from './lib/robots-response'
import { source } from './lib/source'

const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === 'serverFn',
})

// LLM negotiation middleware: if a request for an existing doc page includes
// `Accept: text/markdown`, redirect to the raw .md endpoint. Unknown pages fall
// through to the normal response. Only requests that reach the Worker are
// negotiated: prerendered pages are served by Workers Assets first and keep
// static HTML (discovery is the rel="alternate" markdown link).
const llmMiddleware = createMiddleware().server(({ next, request }) => {
  const target = markdownRedirectTarget(
    request,
    (slugs) => source.getPage(slugs) !== undefined
  )
  if (target) {
    throw redirect({
      href: new URL(target, request.url).href,
      statusCode: 302,
    })
  }

  return next()
})

// Public-cache middleware: mark public, non-personalized GET responses (doc
// pages, the raw .md / llms.txt endpoints, OG images) cacheable so Cloudflare
// Workers Cache (enabled in wrangler.toml) can serve HITs without running this
// Worker. `stale-while-revalidate` serves stale instantly while refreshing in
// the background. The docs site has no per-user content, so `public` is safe.
//
// Skipped: `/api/*` (e.g. the search index endpoint) is left to set its own
// caching, and any response that already declares `Cache-Control` is respected.
// Requests carrying `Authorization` are additionally auto-bypassed by Workers
// Cache itself. See docs/knowledge/workers-cache.md.
const PUBLIC_CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=86400'

const canonicalUrlMiddleware = createMiddleware().server(
  async ({ next, request }) => {
    const url = new URL(request.url)

    // /robots.txt reaches the Worker (run_worker_first in wrangler.toml), so
    // preview hosts answer Disallow: / and production serves the public file.
    if (url.pathname === '/robots.txt') {
      return { response: robotsResponse(url.hostname, robotsTxt) }
    }

    const dest = docsCanonicalRedirect(url.pathname)
    if (dest) {
      throw redirect({
        href: `${dest}${url.search}`,
        statusCode: 301,
      })
    }

    return next()
  }
)

const cacheHeadersMiddleware = createMiddleware().server(
  async ({ next, request }) => {
    const result = await next()

    const url = new URL(request.url)
    const response = result?.response
    if (
      response &&
      request.method === 'GET' &&
      response.status === 200 &&
      !url.pathname.startsWith('/api/') &&
      !request.headers.has('authorization') &&
      !response.headers.has('cache-control')
    ) {
      response.headers.set('Cache-Control', PUBLIC_CACHE_CONTROL)
    }

    // Pages that reach the Worker answer differently to
    // `Accept: text/markdown` (llmMiddleware), so shared caches must key on
    // Accept. Prerendered pages come from Workers Assets and never get here.
    if (response && negotiatesOnAccept(url.pathname)) {
      response.headers.append('Vary', 'Accept')
    }

    if (response && isPreviewHost(url.hostname)) {
      response.headers.set('X-Robots-Tag', 'noindex, nofollow')
    }

    return result
  }
)

export const startInstance = createStart(() => ({
  // cacheHeadersMiddleware runs outermost so it can stamp Cache-Control on the
  // final response returned by the inner middlewares/handlers.
  requestMiddleware: [
    cacheHeadersMiddleware,
    canonicalUrlMiddleware,
    csrfMiddleware,
    llmMiddleware,
  ],
}))
