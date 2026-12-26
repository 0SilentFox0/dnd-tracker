import { vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type {
    PlanFeature,
    PlanId,
    PlanLimitKey,
} from '@/lib/constants/platform/plans';
import { ContentError } from '@/lib/utils/api/content-error';
import { hasFeature, limitsOf } from '@/lib/utils/billing/plan';

/** `vi.mock('@/lib/server/billing/entitlements', () => entitlementsStub())` for tests that mock prisma and don't care about the plan. */
export function entitlementsStub(plan: PlanId = 'legend') {
    return {
        getUserPlan: vi.fn(async () => plan),
        getCampaignPlan: vi.fn(async () => plan),
        getUserPlans: vi.fn(
            async (ids: string[]) => new Map(ids.map((id) => [id, plan]))
        ),
        assertLimit: (p: PlanId, key: PlanLimitKey, count: number) => {
            const limit = limitsOf(p)[key];

            if (count >= limit)
                throw new ContentError(API_ERRORS.PLAN_LIMIT, 403, undefined, {
                    limit,
                });
        },
        assertFeature: (p: PlanId, feature: PlanFeature) => {
            if (!hasFeature(p, feature))
                throw new ContentError(API_ERRORS.PLAN_FEATURE, 403, undefined, {
                    feature,
                });
        },
    };
}
