import {
    type CreatureSize,
    MONSTER_SIZES,
} from '@/lib/constants/content/monster';
import { clamp } from '@/lib/utils/common/clamp';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

const GRID_FALLBACK: Record<number, CreatureSize> = {
    1: 'medium',
    2: 'large',
    3: 'huge',
    4: 'gargantuan',
};

export const sizeIndex = (s: CreatureSize): number => MONSTER_SIZES.indexOf(s);

export function participantSize(
    p: BattleParticipant,
    rules?: Pick<Ruleset, 'system'>
): CreatureSize {
    const fromSystem = rules
        ? ruleSystemOf(rules).magic.targetSize?.(p)
        : undefined;

    if (fromSystem) return fromSystem;

    if (p.abilities.size) return p.abilities.size;

    return GRID_FALLBACK[clamp(Math.round(p.combatStats.gridSize ?? 1), 1, 4)];
}

export function sizeWithin(
    s: CreatureSize,
    range: { min?: CreatureSize; max?: CreatureSize }
): boolean {
    const i = sizeIndex(s);

    if (range.min && i < sizeIndex(range.min)) return false;

    if (range.max && i > sizeIndex(range.max)) return false;

    return true;
}
