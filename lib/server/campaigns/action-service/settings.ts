import { assertCampaignOwner } from './owner';
import { need } from './shared';

import { invalidateCampaignLists } from '@/lib/cache/campaign-list';
import { invalidateAllReference } from '@/lib/cache/tags';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignKind } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { updateCampaignSchema } from '@/lib/schemas/campaign/campaigns';
import {
    CAMPAIGN_INCLUDE,
    CAMPAIGN_OMIT,
} from '@/lib/server/campaigns/lifecycle/create-campaign';
import { deleteCampaignRows } from '@/lib/server/campaigns/lifecycle/delete-campaign-rows';
import { assertCan } from '@/lib/server/content/access';
import { ContentError, parseInput } from '@/lib/server/content/errors';
import {
    withCampaignContentWrite,
    withCampaignRuntimeWrite,
} from '@/lib/server/content/write';
import { afterContentCommit } from '@/lib/server/content/write-context';
import { resolveCoverForPersistence } from '@/lib/supabase/storage/campaign-cover-storage';
import type { Actor } from '@/lib/utils/api/access/actor';
import { isPlatformAdmin } from '@/lib/utils/api/access/platform-admin';

async function assertMayPublish(actor: Actor) {
    const row = await prisma.campaign.findUnique({
        where: { id: actor.campaignId },
        select: { kind: true },
    });

    if (
        actor.via !== 'session' ||
        row?.kind !== CampaignKind.TEMPLATE ||
        !isPlatformAdmin(actor.userId)
    )
        throw new ContentError(API_ERRORS.FORBIDDEN, 403);
}

export async function updateCampaignSettings(actor: Actor, raw: unknown) {
    assertCan(actor, need());

    const data = parseInput(updateCampaignSchema, raw);

    if (data.visibility !== undefined) await assertMayPublish(actor);

    // outside the write: a slow source must not hold the campaign row, and every content write behind it
    if (data.coverImage !== undefined) {
        const cover = await resolveCoverForPersistence(
            data.coverImage,
            actor.campaignId
        );

        if (!cover.ok) throw new ContentError(cover.message, 400);

        data.coverImage = cover.value;
    }

    return withCampaignContentWrite(actor.campaignId, async () => {
        const updated = await prisma.campaign.update({
            where: { id: actor.campaignId },
            data: {
                ...data,
                ...(data.description !== undefined && {
                    description: data.description || null,
                }),
            },
            include: CAMPAIGN_INCLUDE,
            omit: CAMPAIGN_OMIT,
        });

        afterContentCommit(() =>
            invalidateCampaignLists(updated.members.map((m) => m.userId))
        );

        return updated;
    });
}

export async function deleteCampaign(actor: Actor) {
    assertCan(actor, need(true, true));

    return withCampaignRuntimeWrite(actor.campaignId, async () => {
        await assertCampaignOwner(actor);

        const members = await prisma.campaignMember.findMany({
            where: { campaignId: actor.campaignId },
            select: { userId: true },
        });

        await deleteCampaignRows(prisma, actor.campaignId);
        afterContentCommit(async () => {
            await invalidateCampaignLists(members.map((m) => m.userId));
            invalidateAllReference(actor.campaignId);
        });

        return { success: true };
    });
}
