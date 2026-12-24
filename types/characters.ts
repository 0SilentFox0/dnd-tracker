import type { PublicUser } from './campaigns';
import type { ShownInitiative } from './character-sheet';
import type { CharacterGoal, CharacterResources } from './character-state';
import type { CharacterClassEntry } from './classes';
import type { EquippedItems, InventoryItem } from './inventory';

import type {
    AbilityKey,
    SpellcastingAbility,
} from '@/lib/constants/abilities';
import type { CharacterTypeValue, GoalKind } from '@/lib/constants/characters';
import type { HeroKind } from '@/lib/constants/hero-kinds';
import type { SkillLevel } from '@/lib/utils/characters/skills';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { SystemData } from '@/lib/utils/rules/systems/slot';
import type { BackgroundSelection } from '@/types/backgrounds';
import type { HeroRole } from '@/types/character-roster';
import type { CharacterFeat, Picks } from '@/types/choices';

export type { AbilityKey };

export interface CharacterFormData {
    characteristics?: SystemData | null;
    systemBaseline?: unknown;
    basicInfo: {
        name: string;
        type: CharacterTypeValue;
        controlledBy: string;
        level: number;
        class: string;
        subclass?: string;
        classes?: CharacterClassEntry[];
        archetype?: string;
        race: string;
        subrace?: string;
        alignment?: string;
        background?: string;
        backgroundId?: string | null;
        backgroundChoices?: Picks;
        backgroundFeatPicks?: Picks;
        avatar?: string;
    };
    abilityScores: {
        strength: number;
        dexterity: number;
        constitution: number;
        intelligence: number;
        wisdom: number;
        charisma: number;
        primaryAbility: AbilityKey | null;
    };
    combatStats: {
        armorClass: number;
        initiative: number;
        speed: number;
        minTargets: number;
        maxTargets: number;
        morale: number;
    };
    skills: {
        savingThrows: Record<string, boolean>;
        skills: Record<string, SkillLevel>;
    };
    spellcasting: {
        spellcastingAbility?: SpellcastingAbility;
        spellSlots?: Record<string, { max: number; current: number }>;
        knownSpells: string[];
    };
    roleplay: {
        languages: string[];
        proficiencies: Record<string, string[]>;
        immunities?: string[];
    };
    abilities: {
        personalSkillId: string;
    };
    choices?: Partial<BackgroundSelection> & {
        raceChoices: Picks;
        feats: CharacterFeat[];
    };
}

export interface Character {
    id: string;
    campaignId: string;
    type: string;
    controlledBy: string;
    name: string;
    level: number;
    class: string;
    subclass?: string;
    raceChoices?: Picks;
    feats?: CharacterFeat[];
    classes?: CharacterClassEntry[];
    race: string;
    subrace?: string;
    alignment?: string;
    background?: string;
    backgroundId?: string | null;
    backgroundChoices?: Picks;
    backgroundFeatPicks?: Picks;
    avatar?: string;
    strength: number;
    dexterity: number;
    constitution: number;
    intelligence: number;
    wisdom: number;
    charisma: number;
    armorClass: number;
    initiative: number;
    speed: number;
    savingThrows: Record<string, boolean>;
    skills: Record<string, SkillLevel>;
    spellcastingAbility?: SpellcastingAbility | null;
    spellSlots?: Record<string, { max: number; current: number }>;
    knownSpells: string[];
    languages: string[];
    proficiencies: Record<string, string[]>;
    immunities?: string[];
    morale?: number;
    minTargets: number;
    maxTargets: number;
    personalSkillId?: string | null;
    primaryAbility?: AbilityKey | null;
    goals?: CharacterGoal[];
    archetype?: string | null;
    characteristics?: SystemData | null;
    experience?: number;
    skillTreeProgress?: Record<
        string,
        { level?: string; unlockedSkills?: string[] }
    >;
    seenLevel?: number | null;
    createdAt: string;
    updatedAt: string;
    user?: PublicUser | null;
    inventory?: {
        id: string;
        equipped: EquippedItems;
        backpack: InventoryItem[];
        items: InventoryItem[];
        gold: number;
        silver: number;
        copper: number;
    };
}

export type CharacterListItem = Pick<
    Character,
    | 'id'
    | 'campaignId'
    | 'type'
    | 'controlledBy'
    | 'name'
    | 'level'
    | 'class'
    | 'race'
    | 'subrace'
    | 'avatar'
    | 'constitution'
    | 'archetype'
    | 'classes'
    | 'armorClass'
    | 'initiative'
    | 'characteristics'
> & {
    user?: { displayName: string } | null;
    reviewNote?: string | null;
    experience?: number;
    inspiration?: boolean;
    resources?: CharacterResources;
    maxHp?: number;
    /** As the sheet shows it; absent when the list was asked without it or the hero could not be built */
    sheetInitiative?: ShownInitiative;
    role?: HeroRole;
};

export interface DraftInput {
    name: string;
    race: string;
    class: string;
    classId?: string;
    archetype: HeroKind;
    alignment?: string;
    background?: string;
    backgroundId?: string | null;
    backgroundChoices?: Picks;
    backgroundFeatPicks?: Picks;
    avatar?: string;
    method: 'standard' | 'pointBuy' | 'rolled';
    strength: number;
    dexterity: number;
    constitution: number;
    intelligence: number;
    wisdom: number;
    charisma: number;
    primaryAbility?: AbilityKey;
    goals?: Array<{ text: string; kind: GoalKind }>;
    choices?: Partial<BackgroundSelection> & {
        raceChoices?: Picks;
        feats?: CharacterFeat[];
        classChoices?: Picks;
    };
    classSkills?: SkillKey[];
}
