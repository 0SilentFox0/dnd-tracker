import type { Feat } from '@prisma/client';

import {
    featAbilities,
    OwnerKind,
    readAbilities,
} from '@/lib/utils/abilities/read';
import { SYSTEM_CONTENT_COLUMNS as columns } from '@/lib/utils/rules/systems/content-columns';
import type { FeatEntry } from '@/types/content/feats';

export function toFeatData(row: Feat): FeatEntry {
    return {
        id: row.id,
        name: row.name,
        icon: row.icon,
        type: columns.featType(row.type),
        prerequisite: columns.prerequisite(row.prerequisite),
        repeatable: row.repeatable,
        description: row.description,
        abilities: featAbilities(row),
        choices: columns.checkedChoices(row.choices),
        xpCost: row.xpCost,
        maxRank: row.maxRank,
    };
}

/** As the editor takes it: with the abilities no reader can parse, and why */
export function toFeatEditData(row: Feat) {
    const { abilities, issues } = readAbilities(OwnerKind.FEAT, row);

    return {
        ...toFeatData(row),
        abilities,
        abilityIssues: issues,
        choices: columns.checkedChoices(row.choices, { keepBroken: true }),
    };
}
