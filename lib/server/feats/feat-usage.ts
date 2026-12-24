import 'server-only';
import { prisma } from '@/lib/db';

// Parameters remain bound SQL values; quoting the id excludes partial matches.
export async function featInUse(
    campaignId: string,
    featId: string
): Promise<boolean> {
    const pattern = `%"${featId}"%`;

    const rows = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT (
      (SELECT count(*) FROM characters WHERE "campaignId" = ${campaignId}
        AND (feats::text LIKE ${pattern} OR "raceChoices"::text LIKE ${pattern} OR classes::text LIKE ${pattern} OR "backgroundChoices"::text LIKE ${pattern}))
      + (SELECT count(*) FROM backgrounds WHERE "campaignId" = ${campaignId}
        AND ("originFeatId" = ${featId} OR choices::text LIKE ${pattern}))
    )::bigint AS count`;

    return Number(rows[0]?.count ?? 0) > 0;
}
