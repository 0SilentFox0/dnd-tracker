import type { Prisma } from '@prisma/client';

import type { DraftData } from './draft-schema';

import { mergeDraftGoals } from '@/lib/server/systems/kit';
import type { Ruleset } from '@/lib/utils/battle/kit';
import { toInputJson } from '@/lib/utils/common/records/json';
import { splitColumnView } from '@/lib/utils/rules/systems/columns/column-view';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';

export const draftFields = (
    data: DraftData,
    rules: Ruleset,
    storedGoals?: unknown,
    prior?: {
        characteristics?: unknown;
        initiative?: number;
        fields?: Record<string, unknown>;
    }
) => {
    const system = ruleSystemOf(rules);

    return {
        name: data.name,
        race: data.race,
        class: 'class' in data ? data.class : '',
        archetype: statColumnsOf(ruleSystemOf(rules)).has('archetype')
            ? 'archetype' in data
                ? data.archetype
                : null
            : undefined,
        alignment: data.alignment ?? null,
        background: data.background ?? null,
        strength: data.strength,
        dexterity: data.dexterity,
        constitution: data.constitution,
        intelligence: data.intelligence,
        wisdom: data.wisdom,
        charisma: data.charisma,
        primaryAbility: data.primaryAbility ?? null,
        characteristics: splitColumnView(
            { ...data, ...prior?.fields, initiative: prior?.initiative },
            system,
            prior?.characteristics
        ).characteristics as Prisma.InputJsonObject | undefined,
        goals: toInputJson(mergeDraftGoals(storedGoals, data.goals)),
        ...prior?.fields,
        ...(prior?.initiative !== undefined && {
            initiative: prior.initiative,
        }),
    };
};
