import type { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db';
import { systemServerOf } from '@/lib/server/systems/registry';
import {
    type CampaignAccessResult,
    requireCampaignAccess,
} from '@/lib/utils/api/api-auth';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/cache-headers';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { isUniqueRow } from '@/lib/utils/items/item-row';

/** Treasure not handed out stays unnamed: common gear and what a starting package offers */
async function playerRefs(
    campaign: CampaignAccessResult['campaign'],
    where: Prisma.ArtifactWhereInput,
    select: { slug: true; name: true; icon: true }
) {
    const offered = new Set(
        await systemServerOf(campaign.rules).drafts?.kitArtifacts?.(campaign.id)
    );

    const rows = await prisma.artifact.findMany({
        where,
        select: { ...select, modifiers: true },
    });

    return rows.flatMap(({ modifiers, ...ref }) =>
        !isUniqueRow({ modifiers }) || offered.has(ref.slug ?? '')
            ? [ref]
            : []
    );
}

export async function readArtifactRefs({
    id,
}: {
    id: string;
}): Promise<NextResponse> {
    try {
        const access = await requireCampaignAccess(id, false);

        if (access instanceof NextResponse) return access;

        const where = { campaignId: id, slug: { not: null } };

        const select = { slug: true, name: true, icon: true } as const;

        const refs = access.isDM
            ? await prisma.artifact.findMany({ where, select })
            : await playerRefs(access.campaign, where, select);

        return NextResponse.json(refs, { headers: PRIVATE_NO_STORE_HEADERS });
    } catch (error) {
        return handleApiError(error, { action: 'list artifact refs' });
    }
}
