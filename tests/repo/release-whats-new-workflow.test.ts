/**
 * The whats-new job must reach main through a PR. main is protected, so a
 * direct push fails with GH006 (#4284). PRs opened with GITHUB_TOKEN need
 * pull-requests: write.
 */

import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

interface Step {
  name?: string
  uses?: string
  run?: string
}
interface Job {
  permissions?: Record<string, string>
  steps: Step[]
}

const file = fileURLToPath(
  new URL('../../.github/workflows/release.yml', import.meta.url)
)
const job = (
  Bun.YAML.parse(readFileSync(file, 'utf8')) as { jobs: Record<string, Job> }
).jobs['whats-new']
const runs = job.steps.map((s) => s.run ?? '').join('\n')

describe('release.yml whats-new job', () => {
  test('never pushes to main directly', () => {
    expect(runs).not.toMatch(/git push[^\n]*HEAD:main/)
    expect(runs).toContain('chore/whats-new-')
    expect(runs).toContain('gh pr create --base main')
  })

  test('can open PRs', () => {
    expect(job.permissions?.['pull-requests']).toBe('write')
  })

  test('has no dead actions/ai-inference step', () => {
    expect(
      job.steps.some((s) => s.uses?.startsWith('actions/ai-inference'))
    ).toBe(false)
  })
})
