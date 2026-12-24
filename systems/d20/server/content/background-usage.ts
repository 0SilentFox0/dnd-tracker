import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/server/systems/kit';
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

    const rows = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT count(*)::bigint AS count FROM characters c
    LEFT JOIN backgrounds b ON b.id = c."backgroundId" AND b."campaignId" = c."campaignId"
    WHERE c."campaignId" = ${campaignId} AND (b."originFeatId" = ${featId} OR c."backgroundChoices"::text LIKE ${pattern})`;

    return Number(rows[0]?.count ?? 0) > 0;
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
        JSON.stringify(backgroundAsiRules(existing.choices)) !==
            JSON.stringify(backgroundAsiRules(data.choices)) &&
        (await featAsiUsedByBackground(campaignId, existing.id))
    )
        return API_ERRORS.BACKGROUND_ASI_IN_USE;

    return null;
}
