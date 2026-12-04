import { spellcastingModifier, weaponModifier } from './ability-modifier';

import type { AbilityKey } from '@/lib/constants/abilities';
import type { BattleParticipant } from '@/types/battle';

export function d20SpellAttackBonus(
    caster: BattleParticipant,
    weapon: boolean,
    ability?: AbilityKey
): number {
    const { proficiencyBonus } = caster.abilities;

    if (ability) return proficiencyBonus + caster.abilities.modifiers[ability];

    if (weapon && !caster.spellcasting.spellcastingAbility)
        return proficiencyBonus + weaponModifier(caster).mod;

    return (
        caster.spellcasting.spellAttackBonus ??
        proficiencyBonus + spellcastingModifier(caster).mod
    );
}
