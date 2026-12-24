import type { AbilityKey } from '@/lib/constants/abilities';
import type { BattleParticipant } from '@/types/battle';

/** `spellcasting` reads the participant's own casting ability */
export function abilityModOf(
    p: BattleParticipant,
    ability: AbilityKey | 'spellcasting'
): number {
    const key =
        ability === 'spellcasting'
            ? (p.spellcasting.spellcastingAbility ?? 'intelligence')
            : ability;

    return p.abilities.modifiers?.[key] ?? 0;
}
