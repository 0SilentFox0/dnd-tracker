import type { Prisma } from '@prisma/client';

import type { Characteristics } from '@/systems/wfrp/rules/characteristics/keys';
import { withTalentStats } from '@/systems/wfrp/rules/characteristics/talent-stats';

/** One query for the feats behind the given talent ids (campaign-scoped) */
export async function loadFeatsById(
    db: Pick<Prisma.TransactionClient, 'feat'>,
    campaignId: string,
    ids: string[]
): Promise<Map<string, { id: string; abilities: Prisma.JsonValue }>> {
    const rows = ids.length
        ? await db.feat.findMany({
              where: { id: { in: ids }, campaignId },
              select: { id: true, abilities: true },
          })
        : [];

    return new Map(rows.map((r) => [r.id, r]));
}

/** Reloads the bought talents' feats and refreshes the `talentStats` cache */
export async function withStoredTalentStats(
    db: Pick<Prisma.TransactionClient, 'feat'>,
    campaignId: string,
    c: Characteristics
): Promise<Characteristics> {
    return withTalentStats(
        c,
        await loadFeatsById(db, campaignId, Object.keys(c.talents))
    );
}
