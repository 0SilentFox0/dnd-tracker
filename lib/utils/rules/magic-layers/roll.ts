import type { MagicLayersRules } from './schema';

import { resolveFlat } from '@/lib/utils/abilities/engine/core/formula/amount';
import { spellAttackBonus } from '@/lib/utils/battle/spell/numbers/power';
import { clamp } from '@/lib/utils/common/clamp';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export function rollBonusOf(
    rules: Ruleset,
    hero: BattleParticipant
): number | undefined {
    const bonus = rules.magicLayers.roll?.bonus;

    if (bonus === undefined || typeof bonus === 'number') return bonus;

    if (bonus === 'spellAttack') return spellAttackBonus(hero, rules);

    try {
        return resolveFlat(bonus, hero);
    } catch {
        // a formula still being typed
        return undefined;
    }
}

/** Percent of d20 results that miss the target; undefined when `level` asks for no roll */
export function failPercent(
    roll: MagicLayersRules['roll'],
    bonus: number | undefined,
    level: number
): number | undefined {
    if (!roll || bonus === undefined || level < roll.fromLevel)
        return undefined;

    const need = roll.atLeast + roll.perLevel * level - bonus;

    return clamp(need - 1, 0, 20) * 5;
}
