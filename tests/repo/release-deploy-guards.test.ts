/**
 * Guards for release / deploy wiring that drifted silently (#4323, #4324,
 * #4326, #4327, #4329). Each case encodes a failure that was green in CI.
 */
import { describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..')
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')

const dashboardVersion = (
  JSON.parse(read('.github/release-please/dashboard-manifest.json')) as Record<
    string,
    string
  >
)['.']

describe('kustomize base image tag (#4323)', () => {
  test('deployment.yaml image tag equals the dashboard release', () => {
    const tag = read('deploy/kubernetes/base/deployment.yaml').match(
      /image:\s*ghcr\.io\/chmonitor\/chmonitor:(\S+)/
    )?.[1]
    expect(tag).toBe(dashboardVersion)
  })

  test('kustomization.yaml newTag equals the dashboard release', () => {
    const tag = read('deploy/kubernetes/base/kustomization.yaml').match(
      /^\s+newTag:\s*"?([^"\s#]+)"?/m
    )?.[1]
    expect(tag).toBe(dashboardVersion)
  })

  test('release-please bumps both files with the generic updater', () => {
    const config = JSON.parse(
      read('.github/release-please/dashboard-config.json')
    ) as { packages: Record<string, { 'extra-files': unknown[] }> }
    const extra = config.packages['.']['extra-files']
    for (const path of [
      'deploy/kubernetes/base/deployment.yaml',
      'deploy/kubernetes/base/kustomization.yaml',
    ]) {
      expect(extra).toContainEqual({ type: 'generic', path })
      // The generic updater only touches lines carrying the marker.
      expect(read(path)).toMatch(
        /^.*\d+\.\d+\.\d+.*# x-release-please-version\s*$/m
      )
    }
  })

  test('image tags carry no v prefix (release.yml strips it)', () => {
    expect(read('deploy/kubernetes/README.md')).not.toMatch(/newTag:\s*"?v\d/)
    expect(read('deploy/kubernetes/base/kustomization.yaml')).not.toMatch(
      /newTag:\s*"?v\d/
    )
  })
})

describe('chart smoke test targets the deployed host (#4324)', () => {
  test('the smoke step can see BASE', () => {
    const wf = read('.github/workflows/cloudflare.yml')
    const smoke = wf.slice(wf.indexOf('- name: Chart smoke test'))
    const stepBody = smoke.slice(0, smoke.indexOf('\n      # '))
    const verify = wf.slice(
      wf.indexOf('- name: Verify deployment'),
      wf.indexOf('- name: Chart smoke test')
    )
    const exported = /BASE=.*>>\s*"?\$GITHUB_ENV"?/.test(verify)
    const stepEnv = /^\s+BASE:/m.test(stepBody)
    expect(exported || stepEnv).toBe(true)
  })

  test('smoke-test.ts exits 2 on an empty --base-url', () => {
    const r = spawnSync(
      'bun',
      [join(ROOT, 'scripts/smoke-test.ts'), '--base-url', '', '--json'],
      { encoding: 'utf8', timeout: 20000 }
    )
    expect(r.status).toBe(2)
    expect(`${r.stdout}${r.stderr}`).toContain('--base-url')
  })
})

describe('deploy path filters name lockfiles that exist (#4326)', () => {
  test('no filter references the non-existent bun.lock', () => {
    const wf = read('.github/workflows/cloudflare.yml')
    const filters = wf.match(/^\s+- '[^']*lock[^']*'$/gm) ?? []
    expect(filters.length).toBeGreaterThan(0)
    expect(filters.filter((l) => l.includes("'bun.lock'"))).toEqual([])
  })

  test('dashboard and mcp filters watch the root pnpm lockfile + workspace', () => {
    const wf = read('.github/workflows/cloudflare.yml')
    for (const name of ['dashboard', 'mcp']) {
      const start = wf.indexOf(`            ${name}:\n`)
      const block = wf.slice(
        start,
        wf.indexOf('\n            ', start + 20 + name.length) + 1
      )
      const body = wf.slice(start).split(/\n {12}[a-z]+:\n/)[0]
      expect(body).toContain("- 'pnpm-lock.yaml'")
      expect(body).toContain("- 'pnpm-workspace.yaml'")
      expect(block.length).toBeGreaterThan(0)
    }
  })
})

describe('release.yml image tags (#4327)', () => {
  const wf = read('.github/workflows/release.yml')
  const jobs = wf.slice(
    wf.indexOf('  build-docker-amd64:'),
    wf.indexOf('  assets:')
  )

  test('per-arch and manifest sources use the tag commit, not github.sha', () => {
    expect(jobs).not.toContain('github.sha')
    expect(jobs).toContain('git rev-parse HEAD')
  })

  test('latest is gated on being the newest stable release', () => {
    expect(wf).toMatch(
      /type=raw,value=latest,enable=\$\{\{ steps\.release_meta\.outputs\.is_latest == 'true' \}\}/
    )
  })
})

describe('dashboard runtime vars have one source', () => {
  test('apps/dashboard/wrangler.toml declares no [vars] block', () => {
    // Non-secret config lives in apps/dashboard/.env.production (+ .env.preview)
    // and scripts/patch-wrangler-env.ts injects it at deploy. A [vars] block is
    // the second source that once silently broke production, so the rule is a
    // check instead of prose.
    const toml = read('apps/dashboard/wrangler.toml')
    expect(toml).not.toMatch(/^\s*\[(env\.[\w-]+\.)?vars\]\s*$/m)
  })
})

describe('CLI beta guard (#4329)', () => {
  test('accepts any semver Cargo.toml version, not only 0.1.x', () => {
    const wf = read('.github/workflows/cli-rust-release.yml')
    expect(wf).not.toContain('0.1.*)')
  })
})
