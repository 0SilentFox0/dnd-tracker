import type { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import type {
    PaidPlanId,
    PlanFeature,
    PlanId,
    PlanLimitKey,
} from '@/lib/constants/platform/plans';
import { prisma } from '@/lib/db';
import { billingMode } from '@/lib/server/billing/mode';
import { isAdmin } from '@/lib/utils/api/access/admin-access';
import { ContentError } from '@/lib/utils/api/content-error';
import {
    type Entitlement,
    hasFeature,
    isGrantActive,
    limitsOf,
    type PlanAccess,
    type PlanSource,
    resolveAccess,
} from '@/lib/utils/billing/plan';

const PLAN_USER_SELECT = {
    id: true,
    email: true,
    subscriptions: {
        select: {
            plan: true,
            status: true,
            interval: true,
            currentPeriodStart: true,
            currentPeriodEnd: true,
        },
    },
    planGrant: { select: { plan: true, expiresAt: true } },
} as const;

type PlanUser = Prisma.UserGetPayload<{ select: typeof PLAN_USER_SELECT }>;

export interface UserPlanInfo {
    plan: PlanId;
    source: PlanSource;
    isAdmin: boolean;
    grant: { plan: PaidPlanId; expiresAt: Date | null } | null;
    access: PlanAccess;
}

const toGrant = (user: PlanUser): UserPlanInfo['grant'] =>
    user.planGrant && isGrantActive(user.planGrant, new Date())
        ? {
              plan: user.planGrant.plan as PaidPlanId,
              expiresAt: user.planGrant.expiresAt,
          }
        : null;

function planInfoOf(user: PlanUser, now: Date): UserPlanInfo {
    const admin = isAdmin(user);

    const access = resolveAccess({
        mode: billingMode(),
        isAdmin: admin,
        subscriptions: user.subscriptions,
        grant: user.planGrant,
        now,
    });

    return {
        plan: access.plan,
        source: access.source,
        isAdmin: admin,
        grant: access.source === 'admin' ? null : toGrant(user),
        access,
    };
}

/** Inside a transaction pass its client: a second connection can starve the pool. */
type PlanDb = Pick<Prisma.TransactionClient, 'campaign' | 'user'>;

export async function getUserPlanInfo(
    userId: string,
    db: PlanDb = prisma
): Promise<UserPlanInfo> {
    const user = await db.user.findUnique({
        where: { id: userId },
        select: PLAN_USER_SELECT,
    });

    if (!user)
        return planInfoOf(
            { id: userId, email: '', subscriptions: [], planGrant: null },
            new Date()
        );

    return planInfoOf(user, new Date());
}

export async function getUserPlan(
    userId: string,
    db: PlanDb = prisma
): Promise<PlanAccess> {
    return (await getUserPlanInfo(userId, db)).access;
}

export async function getUserPlans(
    userIds: string[]
): Promise<Map<string, PlanAccess>> {
    const users = await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: PLAN_USER_SELECT,
    });

    const now = new Date();

    return new Map(
        users.map((u) => [u.id, planInfoOf(u, now).access])
    );
}

export async function getCampaignPlan(
    campaignId: string,
    db: PlanDb = prisma
): Promise<Entitlement> {
    const campaign = await db.campaign.findUnique({
        where: { id: campaignId },
        select: { dmUserId: true },
    });

    return campaign ? getUserPlan(campaign.dmUserId, db) : 'free';
}

export function assertLimit(
    plan: Entitlement,
    key: PlanLimitKey,
    currentCount: number
): void {
    const limit = limitsOf(plan)[key];

    if (currentCount < limit) return;

    // billing off: the pre-billing message, no upsell
    if (typeof plan !== 'string' && !plan.billing && key === 'campaigns')
        throw new ContentError(API_ERRORS.CAMPAIGN_LIMIT, 403);

    throw new ContentError(API_ERRORS.PLAN_LIMIT, 403, undefined, { limit });
}

export function assertFeature(plan: Entitlement, feature: PlanFeature): void {
    if (!hasFeature(plan, feature))
        throw new ContentError(API_ERRORS.PLAN_FEATURE, 403, undefined, {
            feature,
        });
}
