#!/usr/bin/env bun

import { buildNodeEnv } from './build-node-env'
import { spawn } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'

const SUCCESS_MARKER = '[prerender] - /'
const REQUIRED_ARTIFACTS = ['.output/server/index.mjs', '.output/nitro.json']
const TIMEOUT_MS = 10 * 60 * 1000
const GRACE_MS = 5_000
// Prerender stays ON by default (prod/Docker needs the static HTML). Callers
// that don't need prerendered output (the e2e CI build) opt out by setting
// CHM_SKIP_PRERENDER=1 in the environment — we inherit it rather than force it.
//
// Why this wrapper exists: `BUILD_TARGET=node vite build` finishes writing the
// full `.output` (and prints "[prerender] Prerendered N pages") but the process
// never exits — nitro's in-process prerender render server leaves a ref'd
// socket open (plus worker MessagePorts), so a bare `RUN ... build:node` in
// Docker hangs until the CI timeout. We detect completion from the prerender
// marker + the on-disk artifacts, then reap the lingering process group and
// exit 0.
// buildNodeEnv drops the hosted product's analytics/Sentry keys (Docker runs
// with NODE_ENV=production, which makes Bun load .env.production); opt in with
// CHM_HOSTED_TELEMETRY_BUILD=true if a build really wants them.
const CHILD_ENV = {
  ...buildNodeEnv(process.env),
  BUILD_TARGET: 'node',
}
const WAIT_FOR_PRERENDER_MARKER = CHILD_ENV.CHM_SKIP_PRERENDER !== '1'
const startedAt = Date.now()

let sawSuccessMarker = false
let settled = false
let graceTimer: ReturnType<typeof setTimeout> | undefined
let artifactPoll: ReturnType<typeof setInterval> | undefined
let recentOutput = ''

const child = spawn('bun', ['run', 'build:node'], {
  detached: true,
  env: CHILD_ENV,
  stdio: ['ignore', 'pipe', 'pipe'],
})

function artifactsExist() {
  return REQUIRED_ARTIFACTS.every((path) => {
    if (!existsSync(path)) return false
    return statSync(path).mtimeMs >= startedAt - 1000
  })
}

function stopChild(signal: NodeJS.Signals = 'SIGTERM') {
  if (!child.pid) return
  try {
    process.kill(-child.pid, signal)
  } catch {
    try {
      child.kill(signal)
    } catch {
      /* already gone */
    }
  }
}

function finish(code: number) {
  if (settled) return
  settled = true
  if (graceTimer) clearTimeout(graceTimer)
  if (artifactPoll) clearInterval(artifactPoll)
  clearTimeout(timeout)
  process.exit(code)
}

// Completion is level-triggered (artifacts on disk), but our only success
// SIGNAL from stdout is edge-triggered (the `[prerender] - /` marker lines,
// which all stream during the crawl-list phase BEFORE rendering writes
// artifacts). If we only re-checked on marker chunks we'd miss the moment
// artifacts appear — no more marker lines stream by then. Poll every second so
// `scheduleSuccessfulShutdown()` re-evaluates `artifactsExist()` until the
// build's output is on disk, then reaps the lingering process.
artifactPoll = setInterval(() => scheduleSuccessfulShutdown(), 1_000)
artifactPoll.unref()

function scheduleSuccessfulShutdown() {
  const hasSuccessSignal = WAIT_FOR_PRERENDER_MARKER
    ? sawSuccessMarker
    : artifactsExist()
  if (!hasSuccessSignal || !artifactsExist() || graceTimer || settled) return

  graceTimer = setTimeout(() => {
    if (settled) return
    console.log(
      'TSR node build produced expected artifacts; stopping lingering build process.'
    )
    stopChild()
    finish(0)
  }, GRACE_MS)
}

function stream(chunk: Buffer, target: NodeJS.WriteStream) {
  const text = chunk.toString()
  target.write(text)
  if (!WAIT_FOR_PRERENDER_MARKER) {
    scheduleSuccessfulShutdown()
    return
  }

  recentOutput = (recentOutput + text).slice(-SUCCESS_MARKER.length * 2)
  if (recentOutput.includes(SUCCESS_MARKER)) {
    sawSuccessMarker = true
    scheduleSuccessfulShutdown()
  }
}

const timeout = setTimeout(() => {
  console.error(`TSR node build did not complete within ${TIMEOUT_MS / 1000}s.`)
  stopChild()
  finish(1)
}, TIMEOUT_MS)

child.stdout.on('data', (chunk) => stream(chunk, process.stdout))
child.stderr.on('data', (chunk) => stream(chunk, process.stderr))

child.on('error', (error) => {
  console.error(error)
  finish(1)
})

child.on('exit', (code, signal) => {
  if (settled) return
  if (code === 0) {
    if (artifactsExist()) {
      finish(0)
      return
    }

    console.error(
      `TSR node build exited successfully, but required artifacts are missing: ${REQUIRED_ARTIFACTS.join(', ')}`
    )
    finish(1)
    return
  }

  if (
    (sawSuccessMarker || !WAIT_FOR_PRERENDER_MARKER) &&
    artifactsExist() &&
    signal === 'SIGTERM'
  ) {
    finish(0)
    return
  }

  finish(code ?? 1)
})
