import { API_ERRORS } from '@/lib/constants/api-errors';
import { isDemoCopy } from '@/lib/constants/campaigns';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';

export async function assertNotDemoCopy(campaignId: string): Promise<void> {
    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { demoOwnerId: true },
    });

    if (campaign && isDemoCopy(campaign))
        throw new ContentError(API_ERRORS.DEMO_FEATURE_DISABLED, 403);
}
