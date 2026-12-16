import 'server-only';
import { CampaignKind } from '@/lib/constants/campaigns';
import { prisma } from '@/lib/db';
import { assertLimit, getUserPlan } from '@/lib/server/billing/entitlements';
import { limitsOf } from '@/lib/utils/billing/plan';

export function countOwnedCampaigns(userId: string): Promise<number> {
    return prisma.campaign.count({
        where: {
            dmUserId: userId,
            kind: CampaignKind.CAMPAIGN,
            demoOwnerId: null,
        },
    });
}

export interface CampaignLimitStatus {
    allowed: boolean;
    limit: number;
    billing: boolean;
}

const loadQuota = async (userId: string) => {
    const [plan, owned] = await Promise.all([
        getUserPlan(userId),
        countOwnedCampaigns(userId),
    ]);

    return { plan, owned };
};

export async function getCampaignLimitStatus(
    userId: string
): Promise<CampaignLimitStatus> {
    const { plan, owned } = await loadQuota(userId);

    const limit = limitsOf(plan).campaigns;

    return { allowed: owned < limit, limit, billing: plan.billing === true };
}

export async function canCreateCampaign(userId: string): Promise<boolean> {
    return (await getCampaignLimitStatus(userId)).allowed;
}

export async function assertCanCreateCampaign(userId: string): Promise<void> {
    const { plan, owned } = await loadQuota(userId);

    assertLimit(plan, 'campaigns', owned);
}
