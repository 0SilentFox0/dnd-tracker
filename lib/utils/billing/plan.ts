import {
    ACTIVE_RENEWAL_GRACE_DAYS,
    ACTIVE_SUBSCRIPTION_STATUSES,
    type BillingMode,
    OPEN_FEATURES,
    OPEN_LIMITS,
    PAID_PLAN_IDS,
    type PaidPlanId,
    PAST_DUE_GRACE_DAYS,
    PLAN_FEATURE_KEYS,
    PLAN_FEATURES,
    PLAN_LIMIT_KEYS,
    PLAN_LIMITS,
    PLAN_RANK,
    type PlanFeature,
    type PlanId,
    type PlanLimits,
    UNLIMITED,
} from '@/lib/constants/platform/plans';
import { DAY_MS } from '@/lib/constants/platform/time';

export interface SubscriptionLike {
    plan: string;
    status: string;
    currentPeriodEnd: Date;
    currentPeriodStart?: Date | null;
    interval?: string | null;
}

export interface GrantLike {
    plan: string;
    expiresAt: Date | null;
}

export type PlanSource = 'subscription' | 'grant' | 'free' | 'admin';

export const isPaidPlan = (plan: string): plan is PaidPlanId =>
    (PAID_PLAN_IDS as readonly string[]).includes(plan);

export const isGrantActive = (grant: GrantLike, now: Date): boolean =>
    isPaidPlan(grant.plan) &&
    (grant.expiresAt === null || grant.expiresAt.getTime() > now.getTime());

export const isLiveStatus = (status: string): boolean =>
    (ACTIVE_SUBSCRIPTION_STATUSES as readonly string[]).includes(status);

const PERIOD_FALLBACK_DAYS = { month: 31, year: 365 } as const;

/** Last instant a live subscription still grants its plan. */
function accessUntil(sub: SubscriptionLike): number {
    const end = sub.currentPeriodEnd.getTime();

    if (sub.status !== 'past_due') return end + ACTIVE_RENEWAL_GRACE_DAYS * DAY_MS;

    // `end` is already the renewal that failed, so the retry window counts from the period start
    const periodDays = sub.interval === 'year' ? PERIOD_FALLBACK_DAYS.year : PERIOD_FALLBACK_DAYS.month;

    const start = sub.currentPeriodStart?.getTime() ?? end - periodDays * DAY_MS;

    return Math.min(end, start + PAST_DUE_GRACE_DAYS * DAY_MS);
}

export function resolvePlan(
    subscriptions: readonly SubscriptionLike[],
    now: Date
): PlanId {
    let best: PlanId = 'free';

    for (const sub of subscriptions) {
        if (!isPaidPlan(sub.plan) || !isLiveStatus(sub.status)) continue;

        if (now.getTime() > accessUntil(sub)) continue;

        if (PLAN_RANK[sub.plan] > PLAN_RANK[best]) best = sub.plan;
    }

    return best;
}

export function effectivePlan(
    subscriptions: readonly SubscriptionLike[],
    grant: GrantLike | null | undefined,
    now: Date
): { plan: PlanId; source: PlanSource } {
    const subscribed = resolvePlan(subscriptions, now);

    if (
        grant &&
        isGrantActive(grant, now) &&
        PLAN_RANK[grant.plan as PlanId] > PLAN_RANK[subscribed]
    )
        return { plan: grant.plan as PlanId, source: 'grant' };

    return {
        plan: subscribed,
        source: subscribed === 'free' ? 'free' : 'subscription',
    };
}

export interface PlanAccess {
    plan: PlanId;
    source: PlanSource;
    limits: PlanLimits;
    features: Record<PlanFeature, boolean>;
    /** false: billing is off for this user, access is the pre-billing open one */
    billing: boolean;
}

export type Entitlement = PlanId | PlanAccess;

export const isBillingActive = (mode: BillingMode, isAdmin: boolean): boolean =>
    mode === 'on' || (mode === 'admins' && isAdmin);

export interface AccessInput {
    mode: BillingMode;
    isAdmin: boolean;
    subscriptions: readonly SubscriptionLike[];
    grant: GrantLike | null | undefined;
    now: Date;
}

export function resolveAccess(input: AccessInput): PlanAccess {
    const { mode, isAdmin, subscriptions, grant, now } = input;

    const billing = isBillingActive(mode, isAdmin);

    if (billing && isAdmin && mode === 'on')
        return planAccess('legend', 'admin', true);

    const earned = effectivePlan(subscriptions, grant, now);

    if (billing) return planAccess(earned.plan, earned.source, true);

    const limits = { ...OPEN_LIMITS };

    if (isAdmin) limits.campaigns = UNLIMITED;

    for (const key of PLAN_LIMIT_KEYS)
        limits[key] = Math.max(limits[key], PLAN_LIMITS[earned.plan][key]);

    const features = { ...OPEN_FEATURES };

    for (const key of PLAN_FEATURE_KEYS)
        features[key] = features[key] || PLAN_FEATURES[earned.plan][key];

    return {
        plan: isAdmin ? 'legend' : earned.plan,
        source: isAdmin ? 'admin' : earned.source,
        limits,
        features,
        billing: false,
    };
}

function planAccess(
    plan: PlanId,
    source: PlanSource,
    billing: boolean
): PlanAccess {
    return {
        plan,
        source,
        limits: PLAN_LIMITS[plan],
        features: PLAN_FEATURES[plan],
        billing,
    };
}

export const limitsOf = (plan: Entitlement): PlanLimits =>
    typeof plan === 'string' ? PLAN_LIMITS[plan] : plan.limits;

export const hasFeature = (plan: Entitlement, feature: PlanFeature): boolean =>
    (typeof plan === 'string' ? PLAN_FEATURES[plan] : plan.features)[feature];
