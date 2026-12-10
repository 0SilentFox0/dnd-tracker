import type { AbilityKey } from '@/lib/constants/abilities';
import type { AbilityVariables } from '@/lib/utils/abilities/engine/core/variables';
import { abilityModOf } from '@/lib/utils/battle/participant/ability-mod';
import type { BattleParticipant } from '@/types/battle';

const mod = (key: AbilityKey) => (p: BattleParticipant) =>
    p.abilities.modifiers[key];

const score = (key: AbilityKey) => (p: BattleParticipant) => p.abilities[key];

export const D20_ABILITY_VARIABLES: AbilityVariables = {
    str_mod: mod('strength'),
    dex_mod: mod('dexterity'),
    con_mod: mod('constitution'),
    int_mod: mod('intelligence'),
    wis_mod: mod('wisdom'),
    cha_mod: mod('charisma'),
    str_score: score('strength'),
    dex_score: score('dexterity'),
    con_score: score('constitution'),
    int_score: score('intelligence'),
    wis_score: score('wisdom'),
    cha_score: score('charisma'),
    // a feat's choice-bound ability is substituted at assembly; 0 without a binding choice
    chosen_mod: () => 0,
    chosen_score: () => 0,
    spell_mod: (p) => abilityModOf(p, 'spellcasting'),
    prof: (p) => p.abilities.proficiencyBonus ?? 0,
};
