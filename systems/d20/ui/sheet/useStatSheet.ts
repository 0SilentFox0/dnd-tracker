import { useProfile } from '@/components/character-profile/ProfileContext';
import type { CharacterSheet } from '@/types/characters/sheet';

type StatParts = Pick<
    CharacterSheet,
    | 'abilities'
    | 'primaryAbility'
    | 'proficiency'
    | 'armorClass'
    | 'proficiencies'
    | 'bestToHit'
    | 'saves'
    | 'skills'
    | 'passives'
    | 'magic'
    | 'hitDice'
>;

const NO_STATS: Required<StatParts> = {
    abilities: [],
    primaryAbility: null,
    proficiency: 0,
    armorClass: { total: 0, lines: [] },
    proficiencies: [],
    bestToHit: null,
    saves: [],
    skills: [],
    passives: { perception: 0, investigation: 0, insight: 0 },
    magic: null,
    hitDice: null,
};

/** The open sheet with the parts `d20SheetBlock` fills */
export function useStatSheet() {
    const { sheet } = useProfile();

    return { ...NO_STATS, ...sheet };
}
