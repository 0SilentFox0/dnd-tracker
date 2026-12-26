import type { AbilityKey } from '@/lib/constants/abilities';
import type { Ability } from '@/types/abilities';
import type { Choice, Picks } from '@/types/choices';

export type ClassCaster = 'none' | 'full' | 'half' | 'third' | 'pact';

export type HitDie = 6 | 8 | 10 | 12;

export interface ClassFeature {
    level: number;
    description?: string;
    abilities: Ability[];
    choices?: Choice[];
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

export interface GameClassData {
    id: string;
    name: string;
    icon: string | null;
    color: string | null;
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
export type CharacterClassEntry = {
    classId: string;
    subclassId?: string | null;
    level: number;
    choices?: Picks;
};

export interface ClassLevelUpPick {
    classId?: string;
    subclassId?: string;
    choices?: Picks;
}

export interface ResolvedClassEntry extends CharacterClassEntry {
    class: GameClassData | null;
    subclass: Subclass | null;
}

/** Classes of a campaign whose system levels a hero by class */
export interface HeroClassMode {
    enabled: boolean;
    classes: GameClassData[];
    byId: Record<string, GameClassData>;
    pending: boolean;
}
