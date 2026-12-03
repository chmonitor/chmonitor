import {
  planAllowsCapability,
  requirePlanCapabilityForSubject,
  type SubjectPlanDeps,
} from './plan-capability'
import { getPlan, type PlanId } from './plans'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  spyOn,
} from 'bun:test'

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

// Mirrors SUBJECT_DENY_CACHE_TTL_MS / SUBJECT_CACHE_TTL_MS in plan-capability.ts.
const DENY_TTL_MS = 10_000
const ALLOW_TTL_MS = 60_000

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

  it('caches a denial only for the short TTL: an upgrade takes effect once it ends', async () => {
    const clock = spyOn(Date, 'now')
    const start = 1_000_000
    clock.mockReturnValue(start)
    try {
      const plans: Record<string, PlanId> = {}
      const d = deps(plans)
      const first = await requirePlanCapabilityForSubject(
        'api_mcp_access',
        'user_upgrade',
        d
      )
      expect(first?.status).toBe(402)
      // The plan store now returns a paid plan. Still inside the denial TTL.
      plans.user_upgrade = 'max'
      clock.mockReturnValue(start + DENY_TTL_MS - 1)
      expect(
        (
          await requirePlanCapabilityForSubject(
            'api_mcp_access',
            'user_upgrade',
            d
          )
        )?.status
      ).toBe(402)
      // Past the denial TTL: the new plan is read and allowed.
      clock.mockReturnValue(start + DENY_TTL_MS)
      expect(
        await requirePlanCapabilityForSubject(
          'api_mcp_access',
          'user_upgrade',
          d
        )
      ).toBeNull()
    } finally {
      clock.mockRestore()
    }
  })

  describe('denial TTL (fake clock)', () => {
    let clock: ReturnType<typeof spyOn<typeof Date, 'now'>>
    let start: number
    beforeEach(() => {
      start = Date.now()
      clock = spyOn(Date, 'now')
      clock.mockReturnValue(start)
    })
    afterEach(() => {
      clock.mockRestore()
    })

    it('two denied checks within the TTL make one plan lookup', async () => {
      const d = deps({})
      const first = await requirePlanCapabilityForSubject(
        'api_mcp_access',
        'user_deny_burst',
        d
      )
      clock.mockReturnValue(start + DENY_TTL_MS - 1)
      const second = await requirePlanCapabilityForSubject(
        'api_mcp_access',
        'user_deny_burst',
        d
      )
      expect(first?.status).toBe(402)
      expect(second?.status).toBe(402)
      expect(d.getOwnerPlan.mock.calls.length).toBe(1)
    })

    it('a denied check after the TTL makes a new lookup', async () => {
      const d = deps({})
      await requirePlanCapabilityForSubject(
        'api_mcp_access',
        'user_deny_ttl',
        d
      )
      clock.mockReturnValue(start + DENY_TTL_MS)
      await requirePlanCapabilityForSubject(
        'api_mcp_access',
        'user_deny_ttl',
        d
      )
      expect(d.getOwnerPlan.mock.calls.length).toBe(2)
    })

    it('an allowed decision keeps the longer TTL: still cached past the denial TTL', async () => {
      const d = deps({ user_allow: 'max' })
      await requirePlanCapabilityForSubject('api_mcp_access', 'user_allow', d)
      clock.mockReturnValue(start + DENY_TTL_MS + 1)
      expect(
        await requirePlanCapabilityForSubject('api_mcp_access', 'user_allow', d)
      ).toBeNull()
      expect(d.getOwnerPlan.mock.calls.length).toBe(1)
    })

    it('an allowed decision is re-read after the allowed TTL', async () => {
      const d = deps({ user_allow_ttl: 'max' })
      await requirePlanCapabilityForSubject(
        'api_mcp_access',
        'user_allow_ttl',
        d
      )
      clock.mockReturnValue(start + ALLOW_TTL_MS)
      await requirePlanCapabilityForSubject(
        'api_mcp_access',
        'user_allow_ttl',
        d
      )
      expect(d.getOwnerPlan.mock.calls.length).toBe(2)
    })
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
