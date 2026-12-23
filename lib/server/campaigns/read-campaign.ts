import { CampaignKind, CampaignRole } from '@/lib/constants/campaigns';
import { prisma } from '@/lib/db';
import {
    CAMPAIGN_INCLUDE,
    CAMPAIGN_OMIT,
} from '@/lib/server/campaigns/create-campaign';
import { campaignForViewer } from '@/lib/server/campaigns/viewer-campaign';
import { PUBLIC_USER_SELECT } from '@/lib/server/users/db-user';

export async function listUserCampaigns(userId: string) {
    const campaigns = await prisma.campaign.findMany({
        where: {
            kind: CampaignKind.CAMPAIGN,
            members: { some: { userId } },
        },
        include: {
            members: { include: { user: { select: PUBLIC_USER_SELECT } } },
        },
        omit: CAMPAIGN_OMIT,
        orderBy: { updatedAt: 'desc' },
    });

    return campaigns.map((campaign) =>
        campaignForViewer(
            campaign,
            campaign.members.find((m) => m.userId === userId)?.role ===
                CampaignRole.DM
        )
    );
}

export async function readCampaign(id: string, isDM: boolean) {
    const campaign = await prisma.campaign.findUnique({
        where: { id },
        include: CAMPAIGN_INCLUDE,
        omit: CAMPAIGN_OMIT,
    });

    return campaign && campaignForViewer(campaign, isDM);
}
