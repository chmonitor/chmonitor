// Environment handed to the `bun run build:node` child by build-node-ci.ts.
//
// Docker builds run with NODE_ENV=production, so Bun auto-loads
// apps/dashboard/.env.production before the wrapper script runs. That file
// carries the hosted product's PostHog key and Sentry DSN, and vite.config.ts
// derives VITE_ANALYTICS_KEY / VITE_SENTRY_DSN from them, so without this filter
// every self-hosted image would bake in hosted analytics and error reporting
// that the operator cannot turn off. Drop them unless the build explicitly
// opts in.

/** Hosted telemetry values a Docker/self-hosted node build must not inherit. */
export const HOSTED_TELEMETRY_ENV_KEYS = [
  'CHM_ANALYTICS_KEY',
  'CHM_SENTRY_DSN',
  'VITE_ANALYTICS_KEY',
  'VITE_SENTRY_DSN',
] as const

/** Set to `true` to keep the hosted telemetry keys in the child build env. */
export const HOSTED_TELEMETRY_BUILD_FLAG = 'CHM_HOSTED_TELEMETRY_BUILD'

export function buildNodeEnv(
  env: Record<string, string | undefined>
): Record<string, string | undefined> {
  if (env[HOSTED_TELEMETRY_BUILD_FLAG] === 'true') return { ...env }

  const dropped = new Set<string>(HOSTED_TELEMETRY_ENV_KEYS)
  return Object.fromEntries(
    Object.entries(env).filter(([key]) => !dropped.has(key))
  )
}
