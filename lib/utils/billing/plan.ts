import {
    ACTIVE_SUBSCRIPTION_STATUSES,
    PAST_DUE_GRACE_DAYS,
    PLAN_FEATURES,
    PLAN_LIMITS,
    PLAN_RANK,
    type PlanFeature,
    type PlanId,
    type PlanLimits,
} from '@/lib/constants/plans';
import { DAY_MS } from '@/lib/constants/time';

export interface SubscriptionLike {
    plan: string;
    status: string;
    currentPeriodEnd: Date;
}

export interface GrantLike {
    plan: string;
    expiresAt: Date | null;
}

export type PlanSource = 'subscription' | 'grant' | 'free' | 'admin';

const isPaidPlan = (plan: string): plan is Exclude<PlanId, 'free'> =>
    plan === 'hero' || plan === 'legend';

export const isGrantActive = (grant: GrantLike, now: Date): boolean =>
    isPaidPlan(grant.plan) &&
    (grant.expiresAt === null || grant.expiresAt.getTime() > now.getTime());

const isLive = (status: string): boolean =>
    (ACTIVE_SUBSCRIPTION_STATUSES as readonly string[]).includes(status);

export function resolvePlan(
    subscriptions: readonly SubscriptionLike[],
    now: Date
): PlanId {
    let best: PlanId = 'free';

    for (const sub of subscriptions) {
        if (!isPaidPlan(sub.plan) || !isLive(sub.status)) continue;

        // a missed renewal webhook must not grant access forever; past_due gets a bounded retry window
        const grace = sub.status === 'past_due' ? PAST_DUE_GRACE_DAYS * DAY_MS : 0;

        if (sub.currentPeriodEnd.getTime() + grace < now.getTime()) continue;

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

export const limitsOf = (plan: PlanId): PlanLimits => PLAN_LIMITS[plan];

export const hasFeature = (plan: PlanId, feature: PlanFeature): boolean =>
    PLAN_FEATURES[plan][feature];
