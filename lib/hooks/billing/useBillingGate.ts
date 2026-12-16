'use client';

import { useBilling } from './useBilling';

import { PLAN_FEATURES, type PlanFeature } from '@/lib/constants/plans';

/** Optimistic until the plan is known, so locked UI does not flash for paying users. */
export function usePlanFeature(feature: PlanFeature) {
    const { billing } = useBilling();

    return { allowed: billing ? PLAN_FEATURES[billing.plan][feature] : true };
}
