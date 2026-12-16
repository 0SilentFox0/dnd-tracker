import type { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import type {
    PaidPlanId,
    PlanFeature,
    PlanId,
    PlanLimitKey,
} from '@/lib/constants/plans';
import { prisma } from '@/lib/db';
import { isAdmin } from '@/lib/utils/api/admin-access';
import { ContentError } from '@/lib/utils/api/content-error';
import {
    effectivePlan,
    hasFeature,
    isGrantActive,
    limitsOf,
    type PlanSource,
} from '@/lib/utils/billing/plan';

const PLAN_USER_SELECT = {
    id: true,
    email: true,
    subscriptions: {
        select: { plan: true, status: true, currentPeriodEnd: true },
    },
    planGrant: { select: { plan: true, expiresAt: true } },
} as const;

type PlanUser = Prisma.UserGetPayload<{ select: typeof PLAN_USER_SELECT }>;

export interface UserPlanInfo {
    plan: PlanId;
    source: PlanSource;
    isAdmin: boolean;
    grant: { plan: PaidPlanId; expiresAt: Date | null } | null;
}

const toGrant = (user: PlanUser): UserPlanInfo['grant'] =>
    user.planGrant && isGrantActive(user.planGrant, new Date())
        ? {
              plan: user.planGrant.plan as PaidPlanId,
              expiresAt: user.planGrant.expiresAt,
          }
        : null;

function planInfoOf(user: PlanUser, now: Date): UserPlanInfo {
    if (isAdmin(user))
        return { plan: 'legend', source: 'admin', isAdmin: true, grant: null };

    return {
        ...effectivePlan(user.subscriptions, user.planGrant, now),
        isAdmin: false,
        grant: toGrant(user),
    };
}

export async function getUserPlanInfo(userId: string): Promise<UserPlanInfo> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: PLAN_USER_SELECT,
    });

    if (!user)
        return { plan: 'free', source: 'free', isAdmin: false, grant: null };

    return planInfoOf(user, new Date());
}

export async function getUserPlan(userId: string): Promise<PlanId> {
    return (await getUserPlanInfo(userId)).plan;
}

export async function getUserPlans(
    userIds: string[]
): Promise<Map<string, PlanId>> {
    const users = await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: PLAN_USER_SELECT,
    });

    const now = new Date();

    return new Map(
        users.map((u) => [u.id, planInfoOf(u, now).plan])
    );
}

export async function getCampaignPlan(campaignId: string): Promise<PlanId> {
    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { dmUserId: true },
    });

    return campaign ? getUserPlan(campaign.dmUserId) : 'free';
}

export function assertLimit(
    plan: PlanId,
    key: PlanLimitKey,
    currentCount: number
): void {
    const limit = limitsOf(plan)[key];

    if (currentCount >= limit)
        throw new ContentError(API_ERRORS.PLAN_LIMIT, 403, undefined, {
            limit,
        });
}

export function assertFeature(plan: PlanId, feature: PlanFeature): void {
    if (!hasFeature(plan, feature))
        throw new ContentError(API_ERRORS.PLAN_FEATURE, 403, undefined, {
            feature,
        });
}
