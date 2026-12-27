import { featUpdateError } from './background-usage';
import { D20_TEMPLATE } from './template-checks';

import { prisma, type SystemContentServer } from '@/lib/server/systems/kit';
import { OwnerKind } from '@/lib/utils/battle/kit';
import { toGameClassData } from '@/systems/d20/rules/classes/row';

function classAbilities(row: Parameters<typeof toGameClassData>[0]) {
    const { features, subclasses } = toGameClassData(row);

    return [
        ...features,
        ...subclasses.flatMap((s) => s.features),
    ].flatMap((f) => f.abilities);
}

export const D20_CONTENT: SystemContentServer = {
    abilityOwners: {
        [OwnerKind.CLASS]: {
            contentKind: 'classes',
            order: 60,
            load: (where) =>
                prisma.gameClass.findMany({
                    where,
                    select: { id: true, name: true },
                }),
            async find(where) {
                const row = await prisma.gameClass.findFirst({ where });

                return row && { id: row.id, abilities: classAbilities(row) };
            },
            async loadAll(where) {
                const rows = await prisma.gameClass.findMany({ where });

                return rows.map((row) => ({
                    id: row.id,
                    name: row.name,
                    abilities: classAbilities(row),
                }));
            },
        },
    },
    updateErrors: { feats: featUpdateError },
    template: D20_TEMPLATE,
};
