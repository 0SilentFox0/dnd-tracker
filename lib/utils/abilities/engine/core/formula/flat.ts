import { scaleChance, scaleValue } from '../scales/reading';
import { ABILITY_VARIABLES, FORMULA_VARIABLE_NAMES } from './variables';

import type { Flat } from '@/lib/utils/abilities/schema';
import { evaluateFormula } from '@/lib/utils/battle/common/formula-evaluator';
import { expandDice } from '@/lib/utils/common/dice';
import type { BattleParticipant } from '@/types/battle';

export const FORMULA_VARIABLES: readonly string[] = FORMULA_VARIABLE_NAMES;

const SCALE_VARIABLE = /\bscale_([a-z0-9_]+)/g;

export const usesScale = (flat: unknown): boolean =>
    typeof flat === 'object' &&
    flat !== null &&
    'formula' in flat &&
    String(flat.formula).includes('scale_');

/** Only the scales `text` names are read; without a text, those the participant has */
function scaleVariables(
    p: BattleParticipant,
    ps: BattleParticipant[] | undefined,
    text: string | undefined
): [string, number][] {
    const names =
        text === undefined
            ? Object.keys(p.battleData.scales ?? {}).flatMap((id) => [
                  id,
                  `${id}_chance`,
              ])
            : Array.from(text.matchAll(SCALE_VARIABLE), (m) => m[1]);

    return names.map((name) => {
        const id = name.replace(/_chance$/, '');

        return [
            `scale_${name}`,
            id === name
                ? scaleValue(p, id, ps).value
                : scaleChance(p, id, ps),
        ];
    });
}

export const formulaContext = (
    p: BattleParticipant,
    ps?: BattleParticipant[],
    text?: string
): Record<string, number> =>
    Object.fromEntries([
        ...Object.entries(ABILITY_VARIABLES).map(
            ([name, read]): [string, number] => [name, read(p, ps)]
        ),
        ...scaleVariables(p, ps, text),
    ]);

export function resolveFlat(
    flat: Flat | { spellRoll: number },
    owner: BattleParticipant,
    participants?: BattleParticipant[]
): number {
    if (typeof flat === 'number') return flat;

    return 'formula' in flat
        ? Math.floor(
              evaluateFormula(
                  expandDice(flat.formula, 'average'),
                  formulaContext(owner, participants, flat.formula)
              )
          )
        : 0;
}
