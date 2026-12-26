import { API_ERRORS } from '@/lib/constants/api-errors';
import { isDemoCopy } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';

export async function isDemoCopyCampaign(campaignId: string) {
    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { demoOwnerId: true },
    });

    return !!campaign && isDemoCopy(campaign);
}

export async function assertNotDemoCopy(campaignId: string): Promise<void> {
    if (await isDemoCopyCampaign(campaignId))
        throw new ContentError(API_ERRORS.DEMO_FEATURE_DISABLED, 403);
}
