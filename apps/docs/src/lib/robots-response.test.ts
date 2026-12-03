import { previewRobotsTxt } from './canonical-path'
import { robotsResponse } from './robots-response'
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const productionTxt = readFileSync(
  fileURLToPath(new URL('../../public/robots.txt', import.meta.url)),
  'utf8'
)

describe('robotsResponse', () => {
  test('production serves public/robots.txt unchanged', async () => {
    const res = robotsResponse('docs.chmonitor.dev', productionTxt)
    expect(res.status).toBe(200)
    expect(await res.text()).toBe(productionTxt)
    expect(res.headers.get('x-robots-tag')).toBeNull()
  })

  test.each([
    'preview.docs.chmonitor.dev',
    'chmonitor-docs.example.workers.dev',
  ])('%s disallows everything', async (host) => {
    const res = robotsResponse(host, productionTxt)
    expect(await res.text()).toBe(previewRobotsTxt())
    expect(await robotsResponse(host, productionTxt).text()).toContain(
      'Disallow: /'
    )
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(res.headers.get('content-type')).toContain('text/plain')
  })
})
