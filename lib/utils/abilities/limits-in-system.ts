import { activeIds } from './registry/effects/ownership';

import {
    composition,
    type SystemSelection,
} from '@/lib/utils/rules/systems/catalog';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import { moduleVocab, vocabOwner } from '@/lib/utils/rules/systems/vocab';

/** Limits these rules can neither restore nor use; the others (battle, round, turn, cooldown, chance, pool) work in any battle */
export function foreignLimits(system: SystemSelection): ReadonlySet<string> {
    const active = activeIds(composition(system));

    const foreign = (['abilityLimits', 'abilityLimitFlags'] as const).flatMap(
        (kind) =>
            moduleVocab(kind)
                .map((limit) => limit.id)
                .filter((id) => !active.has(vocabOwner(kind, id) ?? ''))
    );

    return new Set([
        ...(ruleSystemOf({ system }).rest.kinds?.length ? [] : ['perRest']),
        ...foreign,
    ]);
}
