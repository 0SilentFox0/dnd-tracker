import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import {
    proficiencyForChallenge,
    xpForChallenge,
} from '@/systems/d20/constants/challenge';
import type { Unit } from '@/types/content/units';

export const D20_UNIT_RATING: NonNullable<
    RuleSystemDefinition['progression']['unitRating']
> = {
    xp: xpForChallenge,
    bonus: proficiencyForChallenge,
};

/** What the unit form writes when the DM picks a rating */
export function applyChallenge(cr: number | null): Partial<Unit> {
    return cr === null
        ? { cr: null }
        : { cr, proficiencyBonus: proficiencyForChallenge(cr) };
}
