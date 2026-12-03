import { isPreviewHost, previewRobotsTxt } from './canonical-path'

// The Worker answers /robots.txt itself so preview hosts never serve the
// production file. Production returns the file text unchanged.
export function robotsResponse(hostname: string, productionRobotsTxt: string) {
  const preview = isPreviewHost(hostname)
  const headers: Record<string, string> = {
    'Content-Type': 'text/plain; charset=utf-8',
  }
  if (preview) headers['X-Robots-Tag'] = 'noindex, nofollow'
  return new Response(preview ? previewRobotsTxt() : productionRobotsTxt, {
    headers,
  })
}
