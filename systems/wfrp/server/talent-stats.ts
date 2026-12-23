import type { Prisma } from '@prisma/client';

import { keepForeign } from '@/systems/wfrp/rules/characteristics/foreign';
import {
    type Characteristics,
    readCharacteristics,
} from '@/systems/wfrp/rules/characteristics/keys';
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

/** `talentStats` is never taken from a client: DM and create writes recompute it from the talents */
export async function recomputeTalentStats(
    value: unknown,
    ctx: { db: Pick<Prisma.TransactionClient, 'feat'>; campaignId: string }
): Promise<unknown> {
    return keepForeign(
        value,
        await withStoredTalentStats(
            ctx.db,
            ctx.campaignId,
            readCharacteristics({ characteristics: value })
        )
    );
}
