/**
 * A queued main deploy can be replaced by a newer push (GitHub keeps one
 * pending run per concurrency group). The newer run must diff against the
 * last successful deploy, or it skips workers the replaced run changed.
 */
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..')
const workflow = readFileSync(
  resolve(ROOT, '.github/workflows/cloudflare.yml'),
  'utf8'
)

// Split the workflow into step blocks (each starts at "      - name:").
const steps = workflow.split(/^(?= {6}- name: )/m).slice(1)
const filterSteps = steps.filter((s) => s.includes('uses: dorny/paths-filter@'))

describe('cloudflare.yml paths-filter base on push to main', () => {
  test('finds every paths-filter step', () => {
    expect(filterSteps.length).toBe(6)
  })

  test('each paths-filter step takes base from the computed output', () => {
    for (const step of filterSteps) {
      expect(step).toContain('base: ${{ steps.base.outputs.sha }}')
    }
  })

  test('each job with a paths-filter computes the base before it', () => {
    const jobs = workflow.split(/^ {2}(?=[a-z-]+:\n {4}name: )/m).slice(1)
    const withFilter = jobs.filter((j) => j.includes('dorny/paths-filter@'))
    expect(withFilter.length).toBe(6)
    for (const job of withFilter) {
      const base = job.indexOf('id: base')
      const filter = job.indexOf('uses: dorny/paths-filter@')
      expect(base).toBeGreaterThan(-1)
      expect(base).toBeLessThan(filter)
    }
  })

  test('the base step runs only on push to main and checks ancestry', () => {
    const baseSteps = steps.filter((s) => s.includes('id: base\n'))
    expect(baseSteps.length).toBe(6)
    for (const step of baseSteps) {
      expect(step).toContain(
        "if: github.event_name == 'push' && github.ref == 'refs/heads/main'"
      )
      expect(step).toContain('GH_TOKEN: ${{ github.token }}')
      expect(step).toContain('gh run list --workflow cloudflare.yml')
      expect(step).toContain('--branch main --status success')
      expect(step).toContain('git merge-base --is-ancestor')
    }
  })

  test('the workflow can read runs and every filter job has full history', () => {
    expect(workflow).toMatch(/^permissions:\n {2}actions: read\n/m)
    // The dashboard job overrides permissions, so it needs its own grant.
    expect(workflow).toMatch(
      /runs-on: ubuntu-latest\n {4}permissions:\n {6}actions: read\n/
    )
    const checkouts = steps.filter((s) => s.includes('actions/checkout@'))
    expect(checkouts.length).toBeGreaterThanOrEqual(6)
    for (const c of checkouts) expect(c).toContain('fetch-depth: 0')
  })
})
