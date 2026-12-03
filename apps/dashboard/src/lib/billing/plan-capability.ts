/**
 * Server-side plan-capability gate.
 *
 * requirePlanCapability(cap, request) mirrors the style of
 * authorizeFeatureRequest (feature-permissions/server.ts): returns a Response to
 * BLOCK, null to ALLOW.
 *
 * Self-hosted / OSS invariant (hard): when billing context is unavailable —
 * Clerk not configured, no active session, or D1 unreachable — resolveBillingOwner()
 * throws. We catch every resolution error and return null so OSS deployments are
 * NEVER degraded by plan gating. Cloud behaviour is purely additive.
 *
 * Module design: billing-owner and user-subscription are dynamically imported
 * inside requirePlanCapability (matching feature-permissions/server.ts' lazy Clerk
 * import pattern) so that importing THIS module does NOT pull in cloudflare:workers
 * at parse time — this keeps planAllowsCapability unit-testable in Bun.
 */

import type { Plan, PlanCapability } from './plans'

import { hasCapability } from './entitlements'
import { isCloudModeServer } from '@/lib/cloud/cloud-mode'

/**
 * Pure helper: does `plan` grant `cap`? Unit-testable without async / Clerk.
 * Thin alias of hasCapability so callers have a single billing import point.
 */
export function planAllowsCapability(plan: Plan, cap: PlanCapability): boolean {
  return hasCapability(plan, cap)
}

function planCapabilityError(cap: PlanCapability, planId: string): Response {
  return new Response(
    JSON.stringify({
      error: {
        code: 'plan_capability_required',
        message: `Your current plan does not include the "${cap}" capability. Upgrade to unlock it.`,
      },
      details: { capability: cap, planId },
    }),
    {
      status: 402,
      headers: { 'content-type': 'application/json' },
    }
  )
}

/**
 * Server-side capability gate. Returns a 402 Response to block, null to allow.
 *
 * Call this after any auth gate (e.g. authorizeFeatureRequest) — it assumes
 * the caller is authenticated when billing context is available.
 *
 * OSS / self-hosted: if Clerk is not configured or the billing context cannot be
 * resolved for any reason, returns null (open). Cloud-only behaviour is additive.
 *
 * @param cap - The {@link PlanCapability} required by the endpoint.
 * @param _request - The incoming Web Request (accepted for API symmetry with
 *   authorizeFeatureRequest; not forwarded to resolveBillingOwner which reads
 *   the Clerk session from context, not from the request object directly).
 */
export async function requirePlanCapability(
  cap: PlanCapability,
  _request: Request
): Promise<Response | null> {
  let plan: Plan
  try {
    // Dynamic imports prevent cloudflare:workers from being pulled in at
    // module parse time, keeping planAllowsCapability unit-testable in Bun.
    const { resolveBillingOwner } = await import('./billing-owner')
    const { getPlanForOwner } = await import('./user-subscription')

    const owner = await resolveBillingOwner()
    plan = await getPlanForOwner(owner.id)
  } catch {
    // Self-hosted, no Clerk key, cold D1, or any other resolution failure.
    // Hard invariant: never gate OSS. Return null → allow.
    return null
  }

  if (planAllowsCapability(plan, cap)) return null

  return planCapabilityError(cap, plan.id)
}

/** Lookups behind the subject gate; injectable for tests. */
export interface SubjectPlanDeps {
  /** Plan of a billing owner (a user id or a Clerk org id). */
  getOwnerPlan: (ownerId: string) => Promise<Plan>
  /** Clerk org ids the user belongs to. */
  listOrgIds: (userId: string) => Promise<string[]>
}

const defaultSubjectPlanDeps: SubjectPlanDeps = {
  getOwnerPlan: async (ownerId) => {
    const { getPlanForOwner } = await import('./user-subscription')
    return getPlanForOwner(ownerId)
  },
  listOrgIds: async (userId) => {
    const { clerkClient } = await import('@clerk/tanstack-react-start/server')
    const memberships = await clerkClient().users.getOrganizationMembershipList(
      { userId, limit: 100 }
    )
    return memberships.data
      .map((m) => m.organization?.id)
      .filter((id): id is string => Boolean(id))
  },
}

const SUBJECT_CACHE_TTL_MS = 60_000
// Denials expire much sooner, so a user who just upgraded is not stuck on 402
// for a minute. Bursts of denied requests still cost one lookup per window.
const SUBJECT_DENY_CACHE_TTL_MS = 10_000
const SUBJECT_CACHE_MAX = 500

interface SubjectDecision {
  allowed: boolean
  planId: string
}

const subjectDecisionCache = new Map<
  string,
  SubjectDecision & { expires: number }
>()

function cacheSubjectDecision(key: string, decision: SubjectDecision): void {
  if (subjectDecisionCache.size >= SUBJECT_CACHE_MAX) {
    const now = Date.now()
    for (const [k, v] of subjectDecisionCache) {
      if (v.expires <= now) subjectDecisionCache.delete(k)
    }
    // Still full: drop the oldest entry (Map keeps insertion order).
    if (subjectDecisionCache.size >= SUBJECT_CACHE_MAX) {
      const oldest = subjectDecisionCache.keys().next().value
      if (oldest !== undefined) subjectDecisionCache.delete(oldest)
    }
  }
  subjectDecisionCache.set(key, {
    ...decision,
    expires:
      Date.now() +
      (decision.allowed ? SUBJECT_CACHE_TTL_MS : SUBJECT_DENY_CACHE_TTL_MS),
  })
}

/**
 * Does the bearer subject have `cap`? Checks the subject's own plan first;
 * only when that lacks it, any Clerk org the user belongs to may grant it.
 * Throws when a lookup fails (callers fail closed).
 */
async function resolveSubjectDecision(
  cap: PlanCapability,
  subject: string,
  deps: SubjectPlanDeps
): Promise<SubjectDecision> {
  const key = `${cap}:${subject}`
  const hit = subjectDecisionCache.get(key)
  if (hit && hit.expires > Date.now()) {
    return { allowed: hit.allowed, planId: hit.planId }
  }

  const own = await deps.getOwnerPlan(subject)
  let decision: SubjectDecision = {
    allowed: planAllowsCapability(own, cap),
    planId: own.id,
  }
  if (!decision.allowed) {
    const orgIds = await deps.listOrgIds(subject)
    const orgPlans = await Promise.all(
      orgIds.map((id) => deps.getOwnerPlan(id))
    )
    const granting = orgPlans.find((p) => planAllowsCapability(p, cap))
    if (granting) decision = { allowed: true, planId: granting.id }
  }
  // Cache both outcomes, with different TTLs (allowed 60s, denied 10s). Lookup
  // errors throw before this line, so they are never cached (the caller fails
  // closed with 503).
  cacheSubjectDecision(key, decision)
  return decision
}

function planLookupFailedError(): Response {
  return new Response(
    JSON.stringify({
      error: {
        code: 'plan_lookup_failed',
        message: 'Plan verification is temporarily unavailable. Retry shortly.',
      },
    }),
    { status: 503, headers: { 'content-type': 'application/json' } }
  )
}

/**
 * Capability gate for callers that authenticate with a bearer credential (an
 * API key or OAuth token) rather than a browser session. The owner is the
 * verified credential subject, not the Clerk session.
 *
 * Cloud: fails closed. A missing subject or a plan without `cap` returns 402;
 * a failed plan lookup returns 503 `plan_lookup_failed`. Decisions are cached
 * per subject in-isolate: allowed for ~60s, denied for ~10s (so an upgrade
 * takes effect quickly). Self-hosted: always allowed.
 *
 * `deps` is injectable for tests.
 */
export async function requirePlanCapabilityForSubject(
  cap: PlanCapability,
  subject: string | null,
  deps: SubjectPlanDeps = defaultSubjectPlanDeps
): Promise<Response | null> {
  if (!isCloudModeServer()) return null
  if (!subject) return planCapabilityError(cap, 'unresolved')

  let decision: SubjectDecision
  try {
    decision = await resolveSubjectDecision(cap, subject, deps)
  } catch {
    return planLookupFailedError()
  }
  return decision.allowed ? null : planCapabilityError(cap, decision.planId)
}
