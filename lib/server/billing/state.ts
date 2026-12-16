import 'server-only';
import type { BillingInterval } from '@/lib/constants/plans';
import { prisma } from '@/lib/db';
import { getUserPlan } from '@/lib/server/billing/entitlements';
import { countOwnedCampaigns } from '@/lib/server/campaigns/campaign-limit';
import { limitsOf, resolvePlan } from '@/lib/utils/billing/plan';
import type { BillingState } from '@/types/billing';

export async function getBillingState(userId: string): Promise<BillingState> {
    const [plan, subscriptions, customer, campaigns] = await Promise.all([
        getUserPlan(userId),
        prisma.subscription.findMany({ where: { userId } }),
        prisma.billingCustomer.findUnique({
            where: { userId },
            select: { trialUsed: true },
        }),
        countOwnedCampaigns(userId),
    ]);

    const now = new Date();

    const current = subscriptions
        .filter((s) => resolvePlan([s], now) === plan)
        .sort((a, b) => b.currentPeriodEnd.getTime() - a.currentPeriodEnd.getTime())[0];

    return {
        plan,
        status: current?.status ?? null,
        interval: (current?.interval as BillingInterval | undefined) ?? null,
        currentPeriodEnd: current?.currentPeriodEnd.toISOString() ?? null,
        cancelAtPeriodEnd: current?.cancelAtPeriodEnd ?? false,
        trialUsed: customer?.trialUsed ?? false,
        limits: limitsOf(plan),
        usage: { campaigns },
    };
}
