import { Prisma } from '@prisma/client';

import 'server-only';
import { prisma } from '@/lib/db';
import { visibleRows } from '@/lib/server/content/visible-rows';

// Parameters remain bound SQL values; quoting the id excludes partial matches.
export async function featInUse(
    campaignId: string,
    featId: string
): Promise<boolean> {
    const pattern = `%"${featId}"%`;

    const backgrounds = visibleRows('Background', campaignId, {
        where: Prisma.sql`t."originFeatId" = ${featId} OR t.choices::text LIKE ${pattern}`,
    });

    const [row] = await prisma.$queryRaw<{ used: boolean }[]>(Prisma.sql`
    SELECT (
      EXISTS (SELECT 1 FROM characters WHERE "campaignId" = ${campaignId}
        AND (feats::text LIKE ${pattern} OR "raceChoices"::text LIKE ${pattern} OR classes::text LIKE ${pattern} OR "backgroundChoices"::text LIKE ${pattern}))
      OR EXISTS (${backgrounds})
    ) AS used`);

    return row?.used ?? false;
}
