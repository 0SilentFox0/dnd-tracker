import { featUpdateError } from './background-usage';
import { D20_TEMPLATE } from './template-checks';

import type { SystemContentServer } from '@/lib/server/systems/content-types';
import { prisma } from '@/lib/server/systems/kit';
import { OwnerKind } from '@/lib/utils/abilities/read';
import { toGameClassData } from '@/systems/d20/rules/classes/row';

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

                if (!row) return null;

                const { features, subclasses } = toGameClassData(row);

                return {
                    id: row.id,
                    abilities: [
                        ...features,
                        ...subclasses.flatMap((s) => s.features),
                    ].flatMap((f) => f.abilities),
                };
            },
        },
    },
    updateErrors: { feats: featUpdateError },
    template: D20_TEMPLATE,
};
