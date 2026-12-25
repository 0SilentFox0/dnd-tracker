import { CampaignRole } from '@/lib/constants/campaigns';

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
