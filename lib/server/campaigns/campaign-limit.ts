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

export async function canCreateCampaign(userId: string): Promise<boolean> {
    const [plan, owned] = await Promise.all([
        getUserPlan(userId),
        countOwnedCampaigns(userId),
    ]);

    return owned < limitsOf(plan).campaigns;
}

export async function assertCanCreateCampaign(userId: string): Promise<void> {
    const [plan, owned] = await Promise.all([
        getUserPlan(userId),
        countOwnedCampaigns(userId),
    ]);

    assertLimit(plan, 'campaigns', owned);
}
