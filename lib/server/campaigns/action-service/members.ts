import { replaceInviteCode, withInviteCodeRetry } from './invite-code';
import { need } from './shared';

import { invalidateCampaignLists } from '@/lib/cache/campaign-list';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    CampaignRole,
    type CampaignRoleValue,
} from '@/lib/constants/campaigns';
import { prisma } from '@/lib/db';
import { assertLimit, getUserPlan } from '@/lib/server/billing/entitlements';
import { removeParticipant } from '@/lib/server/call/livekit';
import { assertCan } from '@/lib/server/content/access';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignContentWrite } from '@/lib/server/content/write';
import { afterContentCommit, outsideWriteScope } from '@/lib/server/content/write-context';
import { terminateUserSockets } from '@/lib/server/pusher/terminate-user';
import type { Actor } from '@/lib/utils/api/actor';
import { logger } from '@/lib/utils/common/logger';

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

    return withInviteCodeRetry(() => removeMember(actor, memberId));
}

function removeMember(actor: Actor, memberId: string) {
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
        await replaceInviteCode(actor.campaignId);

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

        afterContentCommit(() =>
            outsideWriteScope(() => kickFromCall(actor.campaignId, member.userId))
        );

        afterContentCommit(() =>
            terminateUserSockets(member.userId, {
                action: 'remove member',
                campaignId: actor.campaignId,
            })
        );

        return { success: true };
    });
}

async function kickFromCall(campaignId: string, userId: string) {
    try {
        const session = await prisma.worldSession.findFirst({
            where: { campaignId, endedAt: null },
            select: { id: true },
        });

        if (session) await removeParticipant(session.id, userId);
    } catch (err) {
        logger.warn('[call] kick removed member failed', { campaignId }, err);
    }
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
            select: { campaignId: true, role: true, userId: true },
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

            // the content write holds the campaign row, so a join cannot take the seat in between
            if (member.role === CampaignRole.DM)
                assertLimit(
                    await getUserPlan(campaign.dmUserId),
                    'players',
                    await prisma.campaignMember.count({
                        where: {
                            campaignId: actor.campaignId,
                            role: CampaignRole.PLAYER,
                        },
                    })
                );
        }

        await prisma.campaignMember.updateMany({
            where: { id: memberId },
            data: { role },
        });
        afterContentCommit(() => invalidateCampaignLists([member.userId]));

        if (member.role === CampaignRole.DM && role === CampaignRole.PLAYER)
            afterContentCommit(() =>
                terminateUserSockets(member.userId, {
                    action: 'lower member role',
                    campaignId: actor.campaignId,
                })
            );

        return { success: true };
    });
}
