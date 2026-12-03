import {
  planAllowsCapability,
  requirePlanCapabilityForSubject,
  type SubjectPlanDeps,
} from './plan-capability'
import { getPlan, type PlanId } from './plans'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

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
  beforeEach(() => {
    process.env.CHM_CLOUD_MODE = 'true'
  })
  afterEach(() => {
    if (saved === undefined) delete process.env.CHM_CLOUD_MODE
    else process.env.CHM_CLOUD_MODE = saved
  })

  // Each test uses its own subject: decisions are cached per subject for 60s.
  function deps(
    plans: Record<string, PlanId>,
    orgs: string[] = []
  ): SubjectPlanDeps & { getOwnerPlan: ReturnType<typeof mock> } {
    return {
      getOwnerPlan: mock(async (id: string) => getPlan(plans[id] ?? 'free')),
      listOrgIds: mock(async () => orgs),
    }
  }

  it('blocks a free-plan owner with no orgs with 402', async () => {
    const res = await requirePlanCapabilityForSubject(
      'api_mcp_access',
      'user_free',
      deps({})
    )
    expect(res?.status).toBe(402)
    const body = (await res?.json()) as { error: { code: string } }
    expect(body.error.code).toBe('plan_capability_required')
  })

  it('allows when the subject own plan has the capability, without listing orgs', async () => {
    const d = deps({ user_direct: 'max' })
    expect(
      await requirePlanCapabilityForSubject('api_mcp_access', 'user_direct', d)
    ).toBeNull()
    expect(d.listOrgIds).not.toHaveBeenCalled()
  })

  it('allows when an org plan has the capability', async () => {
    const d = deps({ org_a: 'free', org_b: 'max' }, ['org_a', 'org_b'])
    expect(
      await requirePlanCapabilityForSubject('api_mcp_access', 'user_org', d)
    ).toBeNull()
  })

  it('caches the decision per subject and skips a second lookup', async () => {
    const d = deps({ org_a: 'max' }, ['org_a'])
    await requirePlanCapabilityForSubject('api_mcp_access', 'user_cached', d)
    const calls = d.getOwnerPlan.mock.calls.length
    expect(calls).toBeGreaterThan(0)
    expect(
      await requirePlanCapabilityForSubject('api_mcp_access', 'user_cached', d)
    ).toBeNull()
    expect(d.getOwnerPlan.mock.calls.length).toBe(calls)
  })

  it('does not cache a denial: an upgrade is allowed on the next call', async () => {
    const plans: Record<string, PlanId> = {}
    const d = deps(plans)
    const first = await requirePlanCapabilityForSubject(
      'api_mcp_access',
      'user_upgrade',
      d
    )
    expect(first?.status).toBe(402)
    // The plan store now returns a paid plan. No clock advance.
    plans.user_upgrade = 'max'
    expect(
      await requirePlanCapabilityForSubject('api_mcp_access', 'user_upgrade', d)
    ).toBeNull()
  })

  it('fails closed with 402 when the subject is missing', async () => {
    const res = await requirePlanCapabilityForSubject(
      'api_mcp_access',
      null,
      deps({})
    )
    expect(res?.status).toBe(402)
  })

  it('returns 503 plan_lookup_failed when the lookup throws, and does not cache it', async () => {
    const boom: SubjectPlanDeps = {
      getOwnerPlan: async () => {
        throw new Error('lookup failed')
      },
      listOrgIds: async () => [],
    }
    const res = await requirePlanCapabilityForSubject(
      'api_mcp_access',
      'user_boom',
      boom
    )
    expect(res?.status).toBe(503)
    const body = (await res?.json()) as { error: { code: string } }
    expect(body.error.code).toBe('plan_lookup_failed')
    expect(
      await requirePlanCapabilityForSubject(
        'api_mcp_access',
        'user_boom',
        deps({ user_boom: 'max' })
      )
    ).toBeNull()
  })

  it('never gates self-hosted', async () => {
    process.env.CHM_CLOUD_MODE = 'false'
    expect(
      await requirePlanCapabilityForSubject('api_mcp_access', null, deps({}))
    ).toBeNull()
  })
})
