import 'server-only';
import {
    type BillingInterval,
    parsePriceCurrency,
    type SubscriptionStatus,
} from '@/lib/constants/platform/plans';
import { prisma } from '@/lib/db';
import { getUserPlanInfo } from '@/lib/server/billing/entitlements';
import { countOwnedCampaigns } from '@/lib/server/campaigns/lifecycle/campaign-limit';
import { resolvePlan } from '@/lib/utils/billing/plan';
import type { BillingState } from '@/types/platform/billing';

export async function getBillingState(userId: string): Promise<BillingState> {
    const [{ plan, source, isAdmin, grant, access }, subscriptions, customer, campaigns] = await Promise.all([
        getUserPlanInfo(userId),
        prisma.subscription.findMany({ where: { userId } }),
        prisma.billingCustomer.findUnique({
            where: { userId },
            select: { trialUsed: true, currency: true },
        }),
        countOwnedCampaigns(userId),
    ]);

    const now = new Date();

    const current = subscriptions
        .filter((s) => {
            const own = resolvePlan([s], now);

            return own !== 'free' && (source === 'grant' || own === plan);
        })
        .sort((a, b) => b.currentPeriodEnd.getTime() - a.currentPeriodEnd.getTime())[0];

    return {
        plan,
        source,
        grant: grant
            ? { plan: grant.plan, expiresAt: grant.expiresAt?.toISOString() ?? null }
            : null,
        status: (current?.status as SubscriptionStatus | undefined) ?? null,
        interval: (current?.interval as BillingInterval | undefined) ?? null,
        currentPeriodEnd: current?.currentPeriodEnd.toISOString() ?? null,
        cancelAtPeriodEnd: current?.cancelAtPeriodEnd ?? false,
        trialUsed: customer?.trialUsed ?? false,
        isAdmin,
        currency: parsePriceCurrency(customer?.currency),
        mode: access.billing ? 'on' : 'off',
        limits: access.limits,
        features: access.features,
        usage: { campaigns },
    };
}
