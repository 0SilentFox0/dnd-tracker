import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import type { Unit } from '@/types/units';
import {
    proficiencyForChallenge,
    xpForChallenge,
} from '@/systems/d20/constants/challenge';

export const D20_UNIT_RATING: NonNullable<
    RuleSystemDefinition['progression']['unitRating']
> = {
    xp: xpForChallenge,
    proficiency: proficiencyForChallenge,
};

/** What the unit form writes when the DM picks a rating */
export function applyChallenge(cr: number | null): Partial<Unit> {
    return cr === null
        ? { cr: null }
        : { cr, proficiencyBonus: proficiencyForChallenge(cr) };
}
