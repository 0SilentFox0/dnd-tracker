import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';

/** Everybody who may be the owner of a DM's hero: the owner of the campaign and the members with the role of the DM */
export const dmIdsOf = (campaign: {
    dmUserId?: string | null;
    members?: { userId: string; role: string }[];
}): string[] => [
    ...new Set([
        ...(campaign.dmUserId ? [campaign.dmUserId] : []),
        ...(campaign.members ?? [])
            .filter((m) => m.role === CampaignRole.DM)
            .map((m) => m.userId),
    ]),
];

/** The same, read for a caller that holds only the campaign id */
export async function loadDmIds(campaignId: string): Promise<string[]> {
    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: {
            dmUserId: true,
            members: {
                where: { role: CampaignRole.DM },
                select: { userId: true, role: true },
            },
        },
    });

    return dmIdsOf(campaign ?? {});
}
