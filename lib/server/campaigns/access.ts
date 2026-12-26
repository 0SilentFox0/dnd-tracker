import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { Campaign, CampaignMember } from '@prisma/client';

import 'server-only';
import { getAuthUser } from '@/lib/auth';
import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { PUBLIC_USER_SELECT } from '@/lib/server/users/db-user';
import { campaignNoticeUrl } from '@/lib/utils/campaigns/notice';
import type { PublicUser } from '@/types/campaign/campaigns';

// aiInstructions is DM-only and always omitted from page reads
type PublicCampaign = Omit<Campaign, 'aiInstructions'>;

type AccessCampaign = Omit<PublicCampaign, 'coverImage'>;

type SlimMembership = {
    userId: string;
    role: string;
};

type FullMembership = CampaignMember & { user: PublicUser };

const campaignWithMembership = cache((campaignId: string, userId: string) =>
    prisma.campaign.findUnique({
        where: { id: campaignId },
        include: { members: { where: { userId } } },
        // the cover may still be a data URL of megabytes; only the dashboard shows it
        omit: { aiInstructions: true, coverImage: true },
    })
);

/** Shared within a server render so the layout and its page reuse the same access lookup. */
export function getCampaignForLayout(campaignId: string, userId: string) {
    return campaignWithMembership(campaignId, userId);
}

export async function requireCampaignMember(campaignId: string): Promise<{
    campaign: AccessCampaign;
    userId: string;
    role: string;
    isDM: boolean;
    authUser: Awaited<ReturnType<typeof getAuthUser>>;
}> {
    const authUser = await getAuthUser();

    const userId = authUser.id;

    const campaign = await getCampaignForLayout(campaignId, userId);

    if (!campaign) redirect('/campaigns');

    const member = campaign.members[0];

    if (!member) redirect('/campaigns');

    return {
        // members are not returned: slim access-check map; consumers needing them call requireCampaignWithMembers
        campaign,
        userId,
        role: member.role,
        isDM: member.role === CampaignRole.DM,
        authUser,
    };
}

export async function requireCampaignDM(campaignId: string): Promise<{
    campaign: AccessCampaign;
    userId: string;
    authUser: Awaited<ReturnType<typeof getAuthUser>>;
}> {
    const result = await requireCampaignMember(campaignId);

    if (!result.isDM) {
        redirect(campaignNoticeUrl(campaignId, 'dmOnly'));
    }

    return {
        campaign: result.campaign,
        userId: result.userId,
        authUser: result.authUser,
    };
}

/** DM-only pages of the map library: flag off → redirect to the campaign. */
export async function requireMapLibrary(campaignId: string) {
    const result = await requireCampaignDM(campaignId);

    if (!result.campaign.mapLibraryEnabled)
        redirect(campaignNoticeUrl(campaignId, 'mapLibraryDisabled'));

    return result;
}

export async function requireCampaignWithMembers(campaignId: string): Promise<{
    campaign: PublicCampaign & {
        members: FullMembership[];
        dm: PublicUser | null;
    };
    userId: string;
    role: string;
    isDM: boolean;
    ownMembership: SlimMembership | null;
    authUser: Awaited<ReturnType<typeof getAuthUser>>;
}> {
    const authUser = await getAuthUser();

    const userId = authUser.id;

    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        include: {
            members: {
                include: { user: { select: PUBLIC_USER_SELECT } },
            },
            dm: { select: PUBLIC_USER_SELECT },
        },
        omit: { aiInstructions: true },
    });

    if (!campaign) redirect('/campaigns');

    const member = campaign.members.find((m) => m.userId === userId);

    if (!member) redirect('/campaigns');

    return {
        campaign,
        userId,
        role: member.role,
        isDM: member.role === CampaignRole.DM,
        ownMembership: { userId: member.userId, role: member.role },
        authUser,
    };
}
