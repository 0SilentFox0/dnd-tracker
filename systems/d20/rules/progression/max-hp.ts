import { d20Entries } from '@/systems/d20/rules/classes/entries';
import { classHp } from './class-hp';

import { sheetLineKey } from '@/lib/utils/battle/kit';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import { hitDiceLabel } from '@/systems/d20/rules/classes/derive';

export const d20MaxHp: RuleSystemDefinition['progression']['maxHp'] = ({
    character,
    entries,
}) => {
    const withClass = entries?.some((e) => e.class)
        ? [...d20Entries(entries)]
        : null;

    if (!withClass)
        return {
            total: Math.max(1, classHp([], character.constitution)),
            breakdown: [],
        };

    return {
        total: classHp(withClass, character.constitution),
        breakdown: [
            {
                label: sheetLineKey('hitDice'),
                params: { dice: hitDiceLabel(withClass) },
            },
        ],
    };
};
