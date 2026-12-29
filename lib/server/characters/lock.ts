import { Prisma } from '@prisma/client';

import { readResources } from '@/lib/utils/characters/resources/schema';
import type { CharacterResources } from '@/types/characters/state';

export interface LockedCharacter {
    id: string;
    resources: CharacterResources;
    experience: number;
    characteristics: unknown;
    sheetEffects?: unknown;
}

/** SELECT ... FOR UPDATE in a transaction: read-modify-write of resources/experience keeps concurrent edits. */
export async function lockCharacters(
    tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
    ids: string[],
    campaignId?: string,
    opts?: { nowait: boolean }
): Promise<Map<string, LockedCharacter>> {
    if (ids.length === 0) return new Map();

    const rows = await tx.$queryRaw<
        {
            id: string;
            resources: unknown;
            experience: number;
            characteristics: unknown;
            sheetEffects: unknown;
        }[]
    >`
    SELECT id, resources, experience, characteristics, "sheetEffects" FROM characters WHERE id IN (${Prisma.join(ids)}) ${
        campaignId === undefined
            ? Prisma.empty
            : Prisma.sql`AND "campaignId" = ${campaignId}`
    } ORDER BY id FOR UPDATE${opts?.nowait ? Prisma.sql` NOWAIT` : Prisma.empty}`;

    return new Map(
        rows.map((r) => [
            r.id,
            {
                id: r.id,
                resources: readResources(r.resources),
                experience: r.experience,
                characteristics: r.characteristics,
                sheetEffects: r.sheetEffects,
            },
        ])
    );
}
