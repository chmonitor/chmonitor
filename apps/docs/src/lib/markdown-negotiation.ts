import { negotiatesOnAccept } from './crawler-index'
import { isMarkdownPreferred } from 'fumadocs-core/negotiation'

/**
 * Where to send a request that asks for `Accept: text/markdown`, or null to
 * serve the normal response. Never throws: an unknown page, a non-GET request
 * or an asset path all return null.
 *
 * This only runs for requests that reach the Worker. Prerendered pages are
 * served by Workers Assets before the Worker (see run_worker_first in
 * wrangler.toml), so they are not negotiated. Discovery for those pages is the
 * <link rel="alternate" type="text/markdown"> tag.
 */
export function markdownRedirectTarget(
  request: Request,
  pageExists: (slugs: string[]) => boolean
): string | null {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null

  const url = new URL(request.url)
  if (!negotiatesOnAccept(url.pathname)) return null
  if (!isMarkdownPreferred(request)) return null

  const slugs = url.pathname.split('/').filter(Boolean)
  if (!pageExists(slugs)) return null

  const segments = slugs.length === 0 ? ['index.md'] : [...slugs]
  if (slugs.length > 0) segments[segments.length - 1] += '.md'
  return `/${segments.join('/')}`
}
