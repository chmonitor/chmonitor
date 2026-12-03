// Post-build smoke test: catch docs pages that crash instead of rendering.
//
// Why a real browser, not a plain fetch: this docs site prerenders a static
// SHELL for every page (see vite.config.ts `pages`/`prerender`), but the MDX
// body — including client components like fumadocs-ui's TypeTable
// ("use client") — only renders after the page hydrates in the browser. A
// crash there (e.g. the TypeTable `data=` vs `type=` prop bug, which throws
// "Cannot convert undefined or null to object" and trips the router's error
// boundary) never appears in the server-rendered HTML a plain `fetch()`
// would see — it only exists in the live DOM after hydration and shows up as
// a console error. Confirmed empirically while building this script: a page
// with the broken prop returns HTTP 200 with clean-looking prerendered HTML,
// but Chromium logs `TypeError: Cannot convert undefined or null to object`
// and renders the fumadocs/TanStack error boundary ("Something went wrong!")
// once client JS takes over. Only a headless browser catches that.
//
// Usage: run after `pnpm run build` (needs dist/ to exist). Starts its own
// `vite preview` server, visits every doc page from discoverDocPages(), and
// fails (exit 1, listing every failing URL) on:
//   - non-200 HTTP status
//   - a console error during load
//   - an error-boundary marker in the rendered DOM ("Something went wrong",
//     "Cannot convert", "Application error")
//
// SEO checks (checkSeo below) run on every page too. They only WARN by default
// so head/content work can land separately from this script; set
// SMOKE_STRICT_SEO=1 to make them fail the crawl.
//
// Keep this fast: pages are checked with bounded concurrency and a per-page
// timeout so a full crawl of ~90 pages stays well under 2 minutes.

import { spawn } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { discoverDocPages } from './discover-doc-pages.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const APP_ROOT = join(__dirname, '..')

const PORT = Number(process.env.SMOKE_PORT ?? 4173)
const BASE_URL = `http://localhost:${PORT}`
const CONCURRENCY = Number(process.env.SMOKE_CONCURRENCY ?? 8)
const PAGE_TIMEOUT_MS = 15_000
// Generous: CI runners share CPU with sibling jobs, and a cold vite preview
// boot has been observed to exceed 30s there (flaked PR #2593's build job).
const SERVER_START_TIMEOUT_MS = Number(
  process.env.SMOKE_SERVER_TIMEOUT_MS ?? 120_000,
)

const STRICT_SEO = process.env.SMOKE_STRICT_SEO === '1'

const ERROR_MARKERS = [
  'Something went wrong',
  'Cannot convert undefined or null to object',
  'Application error',
]

function startPreviewServer() {
  const proc = spawn(
    'pnpm',
    ['exec', 'vite', 'preview', '--port', String(PORT), '--strictPort'],
    { cwd: APP_ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  )

  let output = ''
  proc.stdout.on('data', (chunk) => {
    output += chunk.toString()
  })
  proc.stderr.on('data', (chunk) => {
    output += chunk.toString()
  })

  return new Promise((resolve, reject) => {
    const start = Date.now()
    let checking = false
    // Poll the server over HTTP instead of scraping stdout — immune to log
    // format/ANSI changes, and true readiness (a printed URL isn't a bound
    // socket). Any HTTP response, even a 404, means the server is up.
    const check = setInterval(async () => {
      if (checking) return
      checking = true
      try {
        await fetch(BASE_URL, { signal: AbortSignal.timeout(1_000) })
        clearInterval(check)
        resolve(proc)
        return
      } catch {
        // not up yet
      } finally {
        checking = false
      }
      if (Date.now() - start > SERVER_START_TIMEOUT_MS) {
        clearInterval(check)
        reject(
          new Error(
            `preview server did not start within ${SERVER_START_TIMEOUT_MS}ms:\n${output}`,
          ),
        )
      }
    }, 500)

    proc.on('exit', (code) => {
      clearInterval(check)
      if (code !== 0) {
        reject(new Error(`preview server exited early (code ${code}):\n${output}`))
      }
    })
  })
}

// Collect SEO problems from the hydrated DOM of one page.
async function checkSeo(page, path) {
  const facts = await page.evaluate(() => {
    const meta = (name) =>
      document.querySelector(`meta[name="${name}"]`)?.getAttribute('content') ?? ''
    const jsonLd = [...document.querySelectorAll('script[type="application/ld+json"]')]
    return {
      h1Count: document.querySelectorAll('h1').length,
      title: document.title,
      description: meta('description'),
      canonical:
        document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '',
      jsonLd: jsonLd.map((s) => s.textContent ?? ''),
      markdownAlternate: !!document.querySelector(
        'link[rel="alternate"][type="text/markdown"]',
      ),
    }
  })

  const problems = []
  if (facts.h1Count !== 1) problems.push(`expected exactly one <h1>, found ${facts.h1Count}`)
  if (!facts.title) problems.push('missing <title>')
  else if (facts.title.length > 70) {
    problems.push(`<title> is ${facts.title.length} chars (max 70)`)
  }
  const descLength = facts.description.length
  if (descLength < 50 || descLength > 160) {
    problems.push(`meta description is ${descLength} chars (want 50-160)`)
  }
  const wanted = path.length > 1 ? path.replace(/\/$/, '') : path
  let canonicalPath = ''
  try {
    canonicalPath = new URL(facts.canonical, BASE_URL).pathname
    if (canonicalPath.length > 1) canonicalPath = canonicalPath.replace(/\/$/, '')
  } catch {
    // empty or unparsable canonical falls through to the mismatch below
  }
  if (canonicalPath !== wanted) {
    problems.push(`canonical "${facts.canonical}" does not match ${path}`)
  }
  facts.jsonLd.forEach((text, i) => {
    try {
      JSON.parse(text)
    } catch (error) {
      problems.push(`ld+json block ${i + 1} does not parse: ${error.message}`)
    }
  })
  if (!facts.markdownAlternate) {
    problems.push('missing <link rel="alternate" type="text/markdown">')
  }
  return problems
}

async function checkPage(browser, path) {
  const context = await browser.newContext()
  const page = await context.newPage()
  const consoleErrors = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message)
  })

  try {
    const response = await page.goto(`${BASE_URL}${path}`, {
      waitUntil: 'networkidle',
      timeout: PAGE_TIMEOUT_MS,
    })

    const status = response?.status() ?? 0
    if (status < 200 || status >= 400) {
      return { path, ok: false, reason: `HTTP ${status}` }
    }

    // Let client hydration finish and any render error surface.
    await page.waitForTimeout(300)

    const bodyText = await page.evaluate(() => document.body.innerText)
    const marker = ERROR_MARKERS.find((m) => bodyText.includes(m))
    if (marker) {
      return { path, ok: false, reason: `error boundary in DOM: "${marker}"` }
    }

    if (consoleErrors.length > 0) {
      return { path, ok: false, reason: `console error: ${consoleErrors[0]}` }
    }

    const seo = await checkSeo(page, path)
    return { path, ok: true, seo }
  } catch (error) {
    return { path, ok: false, reason: error instanceof Error ? error.message : String(error) }
  } finally {
    await context.close()
  }
}

async function runWithConcurrency(items, limit, worker) {
  const results = []
  let index = 0

  async function next() {
    while (index < items.length) {
      const current = index++
      results[current] = await worker(items[current])
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, next))
  return results
}

async function main() {
  const pages = discoverDocPages()
  if (pages.length === 0) {
    console.error(
      '[smoke] discoverDocPages() found 0 pages — did `pnpm run build` run first?',
    )
    process.exit(1)
  }

  console.log(`[smoke] Starting preview server on :${PORT}...`)
  const server = await startPreviewServer()

  console.log(`[smoke] Launching Chromium, crawling ${pages.length} pages (concurrency ${CONCURRENCY})...`)
  const browser = await chromium.launch()

  let results
  try {
    results = await runWithConcurrency(pages, CONCURRENCY, (p) => checkPage(browser, p.path))
  } finally {
    await browser.close()
    server.kill()
  }

  const failures = results.filter((r) => !r.ok)

  const seoIssues = results.filter((r) => r.ok && r.seo.length > 0)
  if (seoIssues.length > 0) {
    const log = STRICT_SEO ? console.error : console.warn
    log(
      `\n[smoke] SEO ${STRICT_SEO ? 'FAILED' : 'warnings'}: ${seoIssues.length}/${results.length} page(s):\n`,
    )
    for (const r of seoIssues) {
      for (const problem of r.seo) log(`  ${r.path} — ${problem}`)
    }
    if (STRICT_SEO) {
      for (const r of seoIssues) {
        failures.push({ path: r.path, reason: `${r.seo.length} SEO problem(s)` })
      }
    }
  }

  if (failures.length > 0) {
    console.error(`\n[smoke] FAILED: ${failures.length}/${results.length} page(s) errored:\n`)
    for (const f of failures) {
      console.error(`  ${f.path} — ${f.reason}`)
    }
    process.exit(1)
  }

  console.log(`[smoke] OK: all ${results.length} pages rendered cleanly.`)
}

main().catch((error) => {
  console.error('[smoke] crawl failed to run:', error)
  process.exit(1)
})
