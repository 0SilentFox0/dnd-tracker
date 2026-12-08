import type { Prisma } from '@prisma/client';

import type { Characteristics } from '@/systems/wfrp/rules/characteristics/keys';
import { withTalentStats } from '@/systems/wfrp/rules/characteristics/talent-stats';

/** Reloads the bought talents' feats and refreshes the `talentStats` cache */
export async function withStoredTalentStats(
    db: Pick<Prisma.TransactionClient, 'feat'>,
    campaignId: string,
    c: Characteristics
): Promise<Characteristics> {
    const ids = Object.keys(c.talents);

    const rows = ids.length
        ? await db.feat.findMany({
              where: { id: { in: ids }, campaignId },
              select: { id: true, abilities: true },
          })
        : [];

    return withTalentStats(c, new Map(rows.map((r) => [r.id, r])));
}
