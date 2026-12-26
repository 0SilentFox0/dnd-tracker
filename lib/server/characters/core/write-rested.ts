import { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/server/content/errors';
import type { SheetEffectEntry } from '@/lib/utils/characters/sheet-effects/schema';
import type { CharacterResources } from '@/types/characters/state';

export type RestedHero = {
    id: string;
    resources: CharacterResources;
    dead: boolean;
};

/** One statement for the party; the caller holds the row locks. A hero deleted meanwhile undoes the whole rest. */
export async function writeRested(
    tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
    campaignId: string,
    heroes: Pick<RestedHero, 'id' | 'resources'>[],
    denied: Map<string, SheetEffectEntry[]> = new Map()
) {
    const rows = heroes.map(({ id, resources }) => {
        const effects = denied.get(id);

        return Prisma.sql`(${id}::text, ${JSON.stringify(resources)}::jsonb, ${effects ? JSON.stringify(effects) : null}::jsonb)`;
    });

    const written = await tx.$executeRaw`
        UPDATE characters AS c
        SET resources = v.resources,
            "sheetEffects" = COALESCE(v."sheetEffects", c."sheetEffects"),
            "updatedAt" = clock_timestamp() AT TIME ZONE 'utc'
        FROM (VALUES ${Prisma.join(rows)}) AS v(id, resources, "sheetEffects")
        WHERE c.id = v.id AND c."campaignId" = ${campaignId}`;

    if (written !== heroes.length)
        throw new ContentError(API_ERRORS.REST_CHARACTERS_INVALID, 400);
}
