import type { Prisma } from '@prisma/client';

import { toFeatData } from '@/lib/utils/systems-kit/items';
import type { Characteristics } from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_ADVANCEMENT } from '@/systems/wfrp/rules/talents';
import type { Ability } from '@/types/abilities';
import type { FeatEntry } from '@/types/content/feats';

/** Every caller holds a transaction: reading on it takes no second pool connection */
export async function loadTalentFeats(
    db: Pick<Prisma.TransactionClient, 'feat'>,
    campaignId: string,
    heroes: readonly Pick<Characteristics, 'talents'>[]
): Promise<Record<string, FeatEntry>> {
    const ids = [...new Set(heroes.flatMap((h) => Object.keys(h.talents)))];

    if (!ids.length) return {};

    const rows = await db.feat.findMany({
        where: { campaignId, id: { in: ids } },
    });

    return Object.fromEntries(rows.map(toFeatData).map((f) => [f.id, f]));
}

export const talentAbilitiesOf = (
    c: Pick<Characteristics, 'talents'>,
    featsById: Record<string, FeatEntry>
): Ability[] =>
    WFRP_ADVANCEMENT.talentGroups(c.talents, featsById).flatMap(
        (g) => g.abilities
    );
