import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';
import type { Actor } from '@/lib/utils/api/access/actor';

export async function assertCampaignOwner(actor: Actor): Promise<void> {
    const campaign = await prisma.campaign.findUnique({
        where: { id: actor.campaignId },
        select: { dmUserId: true },
    });

    if (!campaign) throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    if (campaign.dmUserId !== actor.userId)
        throw new ContentError(API_ERRORS.FORBIDDEN, 403);
}
