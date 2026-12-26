import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';

/** Stub: the enabled mechanics of the campaign as abilities of a hero or a unit */
export function mechanicAbilities(
    _rules: Pick<Ruleset, 'customMechanics'>,
    _who: 'heroes' | 'units'
): ResolvedAbility[] {
    return [];
}
