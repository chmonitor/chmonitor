import {
  planAllowsCapability,
  requirePlanCapabilityForSubject,
} from './plan-capability'
import { getPlan } from './plans'
import { afterEach, describe, expect, it } from 'bun:test'

/**
 * Pure unit tests for planAllowsCapability.
 * requirePlanCapability is async + Clerk-dependent; integration-tested separately.
 */

describe('planAllowsCapability — sso_rbac_audit (Enterprise-only)', () => {
  it('denies free plan', () => {
    expect(planAllowsCapability(getPlan('free'), 'sso_rbac_audit')).toBe(false)
  })

  it('denies pro plan', () => {
    expect(planAllowsCapability(getPlan('pro'), 'sso_rbac_audit')).toBe(false)
  })

  it('denies max plan', () => {
    expect(planAllowsCapability(getPlan('max'), 'sso_rbac_audit')).toBe(false)
  })

  it('allows enterprise plan', () => {
    expect(planAllowsCapability(getPlan('enterprise'), 'sso_rbac_audit')).toBe(
      true
    )
  })
})

describe('planAllowsCapability — core_monitoring (all tiers)', () => {
  it('allows free', () => {
    expect(planAllowsCapability(getPlan('free'), 'core_monitoring')).toBe(true)
  })

  it('allows pro', () => {
    expect(planAllowsCapability(getPlan('pro'), 'core_monitoring')).toBe(true)
  })

  it('allows max', () => {
    expect(planAllowsCapability(getPlan('max'), 'core_monitoring')).toBe(true)
  })

  it('allows enterprise', () => {
    expect(planAllowsCapability(getPlan('enterprise'), 'core_monitoring')).toBe(
      true
    )
  })
})

describe('planAllowsCapability — api_mcp_access (gate applied at routes/api/mcp.ts POST+GET)', () => {
  it('denies free plan', () => {
    expect(planAllowsCapability(getPlan('free'), 'api_mcp_access')).toBe(false)
  })

  it('denies pro plan', () => {
    expect(planAllowsCapability(getPlan('pro'), 'api_mcp_access')).toBe(false)
  })

  it('allows max plan', () => {
    expect(planAllowsCapability(getPlan('max'), 'api_mcp_access')).toBe(true)
  })

  it('allows enterprise plan', () => {
    expect(planAllowsCapability(getPlan('enterprise'), 'api_mcp_access')).toBe(
      true
    )
  })
})

describe('requirePlanCapabilityForSubject', () => {
  const saved = process.env.CHM_CLOUD_MODE
  afterEach(() => {
    if (saved === undefined) delete process.env.CHM_CLOUD_MODE
    else process.env.CHM_CLOUD_MODE = saved
  })

  const free = async () => getPlan('free')
  const max = async () => getPlan('max')

  it('blocks a free-plan owner in cloud mode with 402', async () => {
    process.env.CHM_CLOUD_MODE = 'true'
    const res = await requirePlanCapabilityForSubject(
      'api_mcp_access',
      'user_1',
      free
    )
    expect(res?.status).toBe(402)
    const body = (await res?.json()) as { error: { code: string } }
    expect(body.error.code).toBe('plan_capability_required')
  })

  it('allows a max-plan owner in cloud mode', async () => {
    process.env.CHM_CLOUD_MODE = 'true'
    expect(
      await requirePlanCapabilityForSubject('api_mcp_access', 'user_1', max)
    ).toBeNull()
  })

  it('fails closed in cloud mode when the owner is missing or the lookup throws', async () => {
    process.env.CHM_CLOUD_MODE = 'true'
    expect(
      (await requirePlanCapabilityForSubject('api_mcp_access', null, max))
        ?.status
    ).toBe(402)
    const boom = async () => {
      throw new Error('lookup failed')
    }
    expect(
      (await requirePlanCapabilityForSubject('api_mcp_access', 'user_1', boom))
        ?.status
    ).toBe(402)
  })

  it('never gates self-hosted', async () => {
    process.env.CHM_CLOUD_MODE = 'false'
    expect(
      await requirePlanCapabilityForSubject('api_mcp_access', null, free)
    ).toBeNull()
  })
})
