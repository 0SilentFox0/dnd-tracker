import { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma, visibleRows } from '@/lib/server/systems/kit';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { backgroundAsiRules } from '@/systems/d20/rules/backgrounds/asi';

export async function backgroundInUse(
    campaignId: string,
    id: string
): Promise<boolean> {
    return (
        (await prisma.character.count({
            where: { campaignId, backgroundId: id },
        })) > 0
    );
}

/** ASI definitions cannot change while a background still uses their stored picks. */
async function featAsiUsedByBackground(
    campaignId: string,
    featId: string
): Promise<boolean> {
    const pattern = `%"${featId}"%`;

    const granting = visibleRows('Background', campaignId, {
        where: Prisma.sql`t."originFeatId" = ${featId}`,
    });

    const [row] = await prisma.$queryRaw<{ used: boolean }[]>(Prisma.sql`
    SELECT EXISTS (
      SELECT 1 FROM characters c
      WHERE c."campaignId" = ${campaignId}
        AND (c."backgroundChoices"::text LIKE ${pattern} OR c."backgroundId" IN (SELECT id FROM (${granting}) b))
    ) AS used`);

    return row?.used ?? false;
}

/** What a background needs from its feat: the origin type and the picks heroes already made */
export async function featUpdateError(
    campaignId: string,
    existing: { id: string; type?: unknown; choices?: unknown },
    data: { type?: unknown; choices?: unknown }
): Promise<string | null> {
    if (
        data.type !== undefined &&
        data.type !== 'origin' &&
        existing.type === 'origin' &&
        (await prisma.background.findFirst({
            where: { campaignId, originFeatId: existing.id },
            select: { id: true },
        }))
    )
        return API_ERRORS.FEAT_IN_USE;

    if (
        data.choices !== undefined &&
        !jsonEqual(
            backgroundAsiRules(existing.choices),
            backgroundAsiRules(data.choices)
        ) &&
        (await featAsiUsedByBackground(campaignId, existing.id))
    )
        return API_ERRORS.BACKGROUND_ASI_IN_USE;

    return null;
}
