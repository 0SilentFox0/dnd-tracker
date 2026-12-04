import type { ChosenSpell } from '@/lib/utils/battle/spell/cast/state';
import type {
    CastSpellParams,
    CastSpellResult,
} from '@/lib/utils/battle/types/spell-process';

/** Utility spells pay the cost and pass the cast test like any cast, but have no targeting, effects or concentration. */
export function castUtility(
    params: CastSpellParams,
    spell: ChosenSpell,
    run: (params: CastSpellParams, spell: ChosenSpell) => CastSpellResult
): CastSpellResult {
    const { definition } = spell;

    const stripped: ChosenSpell = {
        ...spell,
        definition: {
            ...definition,
            targeting: { kind: 'self' },
            resolution: { kind: 'auto' },
            effects: [],
            concentration: undefined,
        },
    };

    return run(
        { ...params, spell: stripped, targetIds: [], aim: undefined },
        stripped
    );
}
