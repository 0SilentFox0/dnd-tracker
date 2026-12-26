import type { AbilityKey } from '@/lib/constants/abilities';
import type { Ability } from '@/types/abilities';
import type {
    HeroClassMode,
    HeroClassRow,
    StoredClassEntry,
} from '@/types/characters/hero-classes';
import type { Picks } from '@/types/characters/picks';

export type ClassCaster = 'none' | 'full' | 'half' | 'third' | 'pact';

export type HitDie = 6 | 8 | 10 | 12;

export interface ClassFeature {
    level: number;
    description?: string;
    abilities: Ability[];
    choices?: unknown[];
}

export interface Subclass {
    id: string;
    name: string;
    icon?: string | null;
    features: ClassFeature[];
}

export interface ClassColumn {
    key: string;
    label: string;
    values: string[];
    pool?: { rest: 'short' | 'long'; regain?: number };
}

export interface GameClassData extends HeroClassRow {
    hitDie: HitDie;
    savingThrows: AbilityKey[];
    proficiencies: {
        armor: string[];
        weapons: string[];
        tools: string[];
        half?: boolean;
    };
    multiclassProficiencies?: {
        armor: string[];
        weapons: string[];
        skills?: { count: number; from: string[] };
    };
    skillChoices: { count: number; from: string[] };
    caster: ClassCaster;
    spellcastingAbility: AbilityKey | null;
    features: ClassFeature[];
    subclassLevel: number | null;
    subclasses: Subclass[];
    columns?: ClassColumn[];
    spellList?: string | null;
}

// alias: an interface is not assignable to a JSON column
export type CharacterClassEntry = StoredClassEntry & {
    subclassId?: string | null;
    choices?: Picks;
};

export interface ResolvedClassEntry extends CharacterClassEntry {
    class: GameClassData | null;
    subclass: Subclass | null;
}

export interface ClassLevelUpPick {
    classId?: string;
    subclassId?: string;
    choices?: Picks;
}

export interface D20ClassMode extends HeroClassMode {
    classes: GameClassData[];
    byId: Record<string, GameClassData>;
}
