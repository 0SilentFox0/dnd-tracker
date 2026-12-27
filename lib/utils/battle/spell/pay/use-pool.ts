import { spellUseKey } from './keys';

import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type { AbilityPool, BattleParticipant } from '@/types/battle';

/** The pool of the uses of one spell, also for the first spend in battle */
export function freshPool(layers: MagicLayersRules, level: number): AbilityPool {
    const { uses, per } = layers.charges;

    return {
        label: '',
        max: uses[level - 1] ?? 0,
        ...(per === 'battle'
            ? { rest: null, volatile: true as const }
            : { rest: per }),
    };
}

/** The spell's pool on the participant, or the one its first spend would make */
export const chargePoolOf = (
    p: BattleParticipant,
    layers: MagicLayersRules,
    spellId: string,
    level: number
): AbilityPool =>
    p.battleData.pools?.[spellUseKey(spellId)] ?? freshPool(layers, level);
