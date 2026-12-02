import { need } from './shared';

import { invalidateCampaignLists } from '@/lib/cache/campaign-list';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    CampaignRole,
    type CampaignRoleValue,
} from '@/lib/constants/campaigns';
import { prisma } from '@/lib/db';
import { assertCan } from '@/lib/server/content/access';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignContentWrite } from '@/lib/server/content/write';
import { afterContentCommit } from '@/lib/server/content/write-context';
import type { Actor } from '@/lib/utils/api/actor';

export async function loadCampaignMembers(campaignId: string) {
    return prisma.campaignMember.findMany({
        where: { campaignId },
        select: {
            id: true,
            userId: true,
            role: true,
            user: { select: { id: true, displayName: true, email: true } },
        },
        orderBy: { joinedAt: 'asc' },
    });
}

export async function removeCampaignMember(actor: Actor, memberId: string) {
    assertCan(actor, need());

    return withCampaignContentWrite(actor.campaignId, async () => {
        const member = await prisma.campaignMember.findUnique({
            where: { id: memberId },
            select: { campaignId: true, role: true, userId: true },
        });

        if (!member) throw new ContentError(API_ERRORS.NOT_FOUND, 404);

        if (member.campaignId !== actor.campaignId)
            throw new ContentError(API_ERRORS.FORBIDDEN, 403);

        if (member.role === CampaignRole.DM)
            throw new ContentError(API_ERRORS.CANNOT_REMOVE_DM, 400);

        await prisma.campaignMember.deleteMany({ where: { id: memberId } });

        const remaining = await prisma.campaignMember.findMany({
            where: { campaignId: actor.campaignId },
            select: { userId: true },
        });

        afterContentCommit(() =>
            invalidateCampaignLists([
                member.userId,
                ...remaining.map((m) => m.userId),
            ])
        );

        return { success: true };
    });
}
export async function setCampaignMemberRole(
    actor: Actor,
    memberId: string,
    role: CampaignRoleValue
) {
    assertCan(actor, need());

    return withCampaignContentWrite(actor.campaignId, async () => {
        const member = await prisma.campaignMember.findUnique({
            where: { id: memberId },
            select: { campaignId: true, userId: true },
        });

        if (!member) throw new ContentError(API_ERRORS.NOT_FOUND, 404);

        if (member.campaignId !== actor.campaignId)
            throw new ContentError(API_ERRORS.FORBIDDEN, 403);

        if (role === CampaignRole.PLAYER) {
            const campaign = await prisma.campaign.findUnique({
                where: { id: actor.campaignId },
                select: { dmUserId: true },
            });

            if (campaign?.dmUserId !== actor.userId)
                throw new ContentError(API_ERRORS.FORBIDDEN, 403);

            if (member.userId === campaign.dmUserId)
                throw new ContentError(API_ERRORS.CANNOT_DEMOTE_OWNER, 400);
        }

        await prisma.campaignMember.updateMany({
            where: { id: memberId },
            data: { role },
        });
        afterContentCommit(() => invalidateCampaignLists([member.userId]));

        return { success: true };
    });
}
