import type { Prisma } from '@prisma/client';

import { CampaignKind, CampaignRole } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { PUBLIC_USER_SELECT } from '@/lib/server/users/db-user';

/** What `Campaign` of `types/campaign/campaigns.ts` promises; `rules` have their own route, which hides sections from players. */
const CAMPAIGN_SELECT = {
    id: true,
    name: true,
    description: true,
    coverImage: true,
    inviteCode: true,
    dmUserId: true,
    maxLevel: true,
    allowPlayerEdit: true,
    critChoiceByDm: true,
    acquaintancesEnabled: true,
    mapLibraryEnabled: true,
    status: true,
    kind: true,
    demoOwnerId: true,
    members: {
        select: {
            id: true,
            userId: true,
            role: true,
            user: { select: PUBLIC_USER_SELECT },
        },
    },
} satisfies Prisma.CampaignSelect;

type CampaignRow = Prisma.CampaignGetPayload<{
    select: typeof CAMPAIGN_SELECT;
}>;

function forViewer(
    { inviteCode, ...campaign }: CampaignRow,
    isDM: boolean
): Omit<CampaignRow, 'inviteCode'> & { inviteCode?: string } {
    return isDM ? { ...campaign, inviteCode } : campaign;
}

export async function listUserCampaigns(userId: string) {
    const campaigns = await prisma.campaign.findMany({
        where: {
            kind: CampaignKind.CAMPAIGN,
            members: { some: { userId } },
        },
        select: CAMPAIGN_SELECT,
        orderBy: { updatedAt: 'desc' },
    });

    return campaigns.map((campaign) =>
        forViewer(
            campaign,
            campaign.members.find((m) => m.userId === userId)?.role ===
                CampaignRole.DM
        )
    );
}

export async function readCampaign(id: string, isDM: boolean) {
    const campaign = await prisma.campaign.findUnique({
        where: { id },
        select: CAMPAIGN_SELECT,
    });

    return campaign && forViewer(campaign, isDM);
}
