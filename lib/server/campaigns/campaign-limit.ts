import 'server-only';
import { CampaignKind } from '@/lib/constants/campaigns';
import { prisma } from '@/lib/db';
import { isAdmin } from '@/lib/utils/api/admin-access';
import { ContentError } from '@/lib/utils/api/content-error';

export const MAX_OWNED_CAMPAIGNS = 1;

export const CAMPAIGN_LIMIT_ERROR = 'errors.campaignLimit';

export async function canCreateCampaign(userId: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true },
    });

    if (user && isAdmin(user)) return true;

    const owned = await prisma.campaign.count({
        where: {
            dmUserId: userId,
            kind: CampaignKind.CAMPAIGN,
            demoOwnerId: null,
        },
    });

    return owned < MAX_OWNED_CAMPAIGNS;
}

export async function assertCanCreateCampaign(userId: string): Promise<void> {
    if (!(await canCreateCampaign(userId)))
        throw new ContentError(CAMPAIGN_LIMIT_ERROR, 403);
}
