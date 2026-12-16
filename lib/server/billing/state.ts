import 'server-only';
import {
    type BillingInterval,
    PRICE_CURRENCIES,
    type PriceCurrency,
} from '@/lib/constants/plans';
import { prisma } from '@/lib/db';
import { getUserPlanInfo } from '@/lib/server/billing/entitlements';
import { countOwnedCampaigns } from '@/lib/server/campaigns/campaign-limit';
import { limitsOf, resolvePlan } from '@/lib/utils/billing/plan';
import type { BillingState } from '@/types/billing';

const parseCurrency = (value: string | null | undefined): PriceCurrency | null =>
    (PRICE_CURRENCIES as readonly string[]).includes(value ?? '')
        ? (value as PriceCurrency)
        : null;

export async function getBillingState(userId: string): Promise<BillingState> {
    const [{ plan, isAdmin }, subscriptions, customer, campaigns] = await Promise.all([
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
        .filter((s) => resolvePlan([s], now) === plan)
        .sort((a, b) => b.currentPeriodEnd.getTime() - a.currentPeriodEnd.getTime())[0];

    return {
        plan,
        status: current?.status ?? null,
        interval: (current?.interval as BillingInterval | undefined) ?? null,
        currentPeriodEnd: current?.currentPeriodEnd.toISOString() ?? null,
        cancelAtPeriodEnd: current?.cancelAtPeriodEnd ?? false,
        trialUsed: customer?.trialUsed ?? false,
        isAdmin,
        currency: parseCurrency(customer?.currency),
        limits: limitsOf(plan),
        usage: { campaigns },
    };
}
