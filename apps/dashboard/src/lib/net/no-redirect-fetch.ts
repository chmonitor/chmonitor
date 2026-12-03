/**
 * Outbound fetch that never follows a redirect.
 *
 * Callers validate only the URL they were given (SSRF guard), so a redirect hop
 * to an unvalidated location must fail. the "error" redirect mode is not an option:
 * Cloudflare Workers does not implement it and throws a TypeError when the
 * Request is built. `redirect: 'manual'` works on every runtime, so the 3xx
 * check is done here instead.
 */

/** Thrown when an outbound request answers with a redirect. */
export class RedirectBlockedError extends Error {
  readonly status: number | undefined

  constructor(status?: number) {
    super(
      status === undefined
        ? 'Redirect not followed'
        : `Redirect not followed (HTTP ${status})`
    )
    this.name = 'RedirectBlockedError'
    this.status = status
  }
}

/**
 * True for a 3xx redirect, or the opaque redirect a browser returns for `manual`.
 * 304 Not Modified is a cache answer, not a redirect, so it is not one.
 */
export function isRedirectResponse(response: Response): boolean {
  if (response.type === 'opaqueredirect') return true
  return (
    response.status >= 300 && response.status <= 399 && response.status !== 304
  )
}

/** Throw {@link RedirectBlockedError} for a redirect response, else return it. */
export function assertNotRedirect(response: Response): Response {
  if (isRedirectResponse(response)) {
    // Release the connection; the body of a redirect is never wanted.
    response.body?.cancel().catch(() => {})
    throw new RedirectBlockedError(response.status || undefined)
  }
  return response
}

/**
 * `fetch` with `redirect: 'manual'` that rejects any redirect response.
 * `fetchImpl` defaults to the global `fetch`, read at call time.
 */
export async function fetchNoRedirect(
  input: Parameters<typeof fetch>[0],
  init?: Parameters<typeof fetch>[1],
  fetchImpl?: typeof fetch
): Promise<Response> {
  const doFetch = fetchImpl ?? globalThis.fetch
  return assertNotRedirect(
    await doFetch(input, { ...init, redirect: 'manual' })
  )
}
