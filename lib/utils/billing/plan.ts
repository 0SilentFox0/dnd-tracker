import {
    ACTIVE_SUBSCRIPTION_STATUSES,
    PLAN_FEATURES,
    PLAN_LIMITS,
    PLAN_RANK,
    type PlanFeature,
    type PlanId,
    type PlanLimits,
} from '@/lib/constants/plans';

export interface SubscriptionLike {
    plan: string;
    status: string;
    currentPeriodEnd: Date;
}

const isPaidPlan = (plan: string): plan is Exclude<PlanId, 'free'> =>
    plan === 'hero' || plan === 'legend';

const isLive = (status: string): boolean =>
    (ACTIVE_SUBSCRIPTION_STATUSES as readonly string[]).includes(status);

export function resolvePlan(
    subscriptions: readonly SubscriptionLike[],
    now: Date
): PlanId {
    let best: PlanId = 'free';

    for (const sub of subscriptions) {
        if (!isPaidPlan(sub.plan) || !isLive(sub.status)) continue;

        // a missed renewal webhook must not grant access forever; past_due is Stripe's retry window
        if (sub.status !== 'past_due' && sub.currentPeriodEnd < now) continue;

        if (PLAN_RANK[sub.plan] > PLAN_RANK[best]) best = sub.plan;
    }

    return best;
}

export const limitsOf = (plan: PlanId): PlanLimits => PLAN_LIMITS[plan];

export const hasFeature = (plan: PlanId, feature: PlanFeature): boolean =>
    PLAN_FEATURES[plan][feature];
