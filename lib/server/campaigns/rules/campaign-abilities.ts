import 'server-only';
import { prisma } from '@/lib/db';
import { systemContent } from '@/lib/server/systems/registry';
import { type OwnerKind, readAbilities } from '@/lib/utils/abilities/read';
import type { Ability } from '@/lib/utils/abilities/schema';

/** Every ability written in the campaign's content, creatures aside, with the name of its owner */
export async function campaignAbilities(
    campaignId: string
): Promise<{ name: string; ability: Ability }[]> {
    const where = { campaignId };

    const select = { id: true, name: true, abilities: true } as const;

    const groups = await Promise.all([
        prisma.race
            .findMany({ where, select })
            .then((rows) => ({ kind: 'race', rows })),
        prisma.artifact
            .findMany({ where, select })
            .then((rows) => ({ kind: 'artifact', rows })),
        prisma.feat
            .findMany({ where, select })
            .then((rows) => ({ kind: 'feat', rows })),
        ...Object.entries(systemContent('abilityOwners')).map(
            async ([kind, owner]) => ({
                kind,
                rows: await owner.loadAll(where),
            })
        ),
    ]);

    return groups.flatMap(({ kind, rows }) =>
        rows.flatMap((row) =>
            readAbilities(kind as OwnerKind, row).abilities.map((ability) => ({
                name: row.name,
                ability,
            }))
        )
    );
}
