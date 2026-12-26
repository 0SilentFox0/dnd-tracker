import { need } from './shared';

import { invalidateCampaignLists } from '@/lib/cache/campaign-list';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignKind, isDemoCopy } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { assertCan } from '@/lib/server/content/access';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import {
    afterContentCommit,
    currentContentWrite,
} from '@/lib/server/content/write-context';
import type { Actor } from '@/lib/utils/api/access/actor';
import {
    generateInviteCode,
    INVITE_CODE_ATTEMPTS,
    isInviteCodeClash,
} from '@/lib/utils/campaigns/invite-code';

/** `write` must open the transaction itself: a clash aborts it, so an outer one cannot be retried here. */
export async function withInviteCodeRetry<T>(
    write: () => Promise<T>
): Promise<T> {
    const attempts = currentContentWrite() ? 1 : INVITE_CODE_ATTEMPTS;

    for (let attempt = 1; ; attempt++) {
        try {
            return await write();
        } catch (error) {
            if (attempt >= attempts || !isInviteCodeClash(error)) throw error;
        }
    }
}

export async function replaceInviteCode(campaignId: string): Promise<string> {
    const inviteCode = generateInviteCode();

    await prisma.campaign.update({
        where: { id: campaignId },
        data: { inviteCode },
        select: { id: true },
    });

    return inviteCode;
}

export async function rotateInviteCode(actor: Actor) {
    assertCan(actor, need(true, true));

    return withInviteCodeRetry(() =>
        withCampaignRuntimeWrite(actor.campaignId, async () => {
            const campaign = await prisma.campaign.findUnique({
                where: { id: actor.campaignId },
                select: {
                    kind: true,
                    demoOwnerId: true,
                    members: { select: { userId: true } },
                },
            });

            if (!campaign)
                throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

            if (campaign.kind === CampaignKind.TEMPLATE)
                throw new ContentError(API_ERRORS.TEMPLATE_NOT_JOINABLE, 403);

            if (isDemoCopy(campaign))
                throw new ContentError(API_ERRORS.DEMO_NOT_JOINABLE, 403);

            const inviteCode = await replaceInviteCode(actor.campaignId);

            afterContentCommit(() =>
                invalidateCampaignLists(campaign.members.map((m) => m.userId))
            );

            return { inviteCode };
        })
    );
}
