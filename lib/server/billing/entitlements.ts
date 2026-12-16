import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import type {
    PlanFeature,
    PlanId,
    PlanLimitKey,
} from '@/lib/constants/plans';
import { prisma } from '@/lib/db';
import { isAdmin } from '@/lib/utils/api/admin-access';
import { ContentError } from '@/lib/utils/api/content-error';
import { hasFeature, limitsOf, resolvePlan } from '@/lib/utils/billing/plan';

const PLAN_USER_SELECT = {
    id: true,
    email: true,
    subscriptions: {
        select: { plan: true, status: true, currentPeriodEnd: true },
    },
} as const;

export async function getUserPlanInfo(
    userId: string
): Promise<{ plan: PlanId; isAdmin: boolean }> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: PLAN_USER_SELECT,
    });

    if (!user) return { plan: 'free', isAdmin: false };

    if (isAdmin(user)) return { plan: 'legend', isAdmin: true };

    return {
        plan: resolvePlan(user.subscriptions, new Date()),
        isAdmin: false,
    };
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
        users.map((u) => [
            u.id,
            isAdmin(u) ? 'legend' : resolvePlan(u.subscriptions, now),
        ])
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
