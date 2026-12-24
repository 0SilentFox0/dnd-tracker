import { useProfile } from '@/components/character-profile/ProfileContext';
import type { SheetBlockPart } from '@/lib/utils/rules/systems/types';

const NO_STATS: Required<Omit<SheetBlockPart, 'morale'>> = {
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
