import type { AbilityKey } from '@/lib/constants/abilities';
import type { BattleParticipant } from '@/types/battle';

const ABILITY_LABELS = {
    strength: 'STR',
    dexterity: 'DEX',
    constitution: 'CON',
    intelligence: 'INT',
    wisdom: 'WIS',
    charisma: 'CHA',
} as const;

export interface AbilityModifier {
    mod: number;
    label: string;
    key?: AbilityKey;
}

export function spellcastingModifier(p: BattleParticipant): AbilityModifier {
    const ability = p.spellcasting?.spellcastingAbility;

    if (!ability) return { mod: 0, label: '' };

    return {
        mod: p.abilities.modifiers[ability],
        label: ABILITY_LABELS[ability],
        key: ability,
    };
}

export function weaponModifier(p: BattleParticipant): AbilityModifier {
    if (p.spellcasting?.spellcastingAbility) return spellcastingModifier(p);

    const { strength, dexterity } = p.abilities.modifiers;

    return strength >= dexterity
        ? { mod: strength, label: ABILITY_LABELS.strength, key: 'strength' }
        : { mod: dexterity, label: ABILITY_LABELS.dexterity, key: 'dexterity' };
}
