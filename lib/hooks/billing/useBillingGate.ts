'use client';

import { useBilling } from './useBilling';

import type { PlanFeature } from '@/lib/constants/platform/plans';

/** Optimistic while loading so locked UI does not flash for paying users; locked when the request failed. */
export function usePlanFeature(feature: PlanFeature) {
    const { billing, error } = useBilling();

    return { allowed: billing ? billing.features[feature] : !error };
}
