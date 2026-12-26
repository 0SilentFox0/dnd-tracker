import type { AbilityKey } from '@/lib/constants/abilities';
import type { WeaponTrait } from '@/lib/constants/content/weapon-traits';
import type { SpellGroupIconKey } from '@/lib/constants/spells/groups';
import type { Ability } from '@/lib/utils/abilities/schema';
import type { ArmorStats } from '@/lib/utils/artifacts/armor-stats';
import type { WeaponStats } from '@/lib/utils/artifacts/weapon-stats';
import type { ItemStats } from '@/lib/utils/items/item-stats';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type {
    ComponentFlags,
    SpellIngredient,
} from '@/lib/utils/spells/ingredients/types';
import type {
    SpellCastingTime,
    SpellCost,
    SpellEffect,
    SpellResolution,
    SpellTargeting,
} from '@/lib/utils/spells/model/schema';
import type {
    Choice,
    FeatPrerequisite,
    FeatType,
} from '@/systems/d20/types/choices';
import type { ClassCaster, ClassColumn } from '@/systems/d20/types/classes';
import type { UnitSpellcasting, UnitStatblock } from '@/types/content/units';

export const SRD_KINDS = [
    'spell-groups',
    'spells',
    'races',
    'classes',
    'feats',
    'backgrounds',
    'units',
    'artifacts',
] as const;

export type SrdKind = (typeof SRD_KINDS)[number];

export interface SpellGroupRow {
    slug: string;
    name: string;
    color: string;
    icon: SpellGroupIconKey;
}

export interface SpellRow {
    slug: string;
    name: string;
    level: number;
    groupId: string;
    description: string;
    cost: SpellCost;
    casting?: SpellCastingTime;
    dice: number;
    dieSides?: 4 | 6 | 8 | 10 | 12;
    concentration: boolean;
    ritual?: boolean;
    upcastDice?: number;
    upcastTargets?: number;
    addAbilityMod?: boolean;
    fixedDice?: boolean;
    damageBonus?: number;
    targeting: SpellTargeting;
    resolution: SpellResolution;
    spellEffects: SpellEffect[];
    lists: string[];
    ingredients?: SpellIngredient[];
    componentFlags?: ComponentFlags;
    executionMode?: 'utility';
}

export interface RaceRow {
    slug: string;
    name: string;
    passiveAbility: { name: string; description: string };
    abilities: Ability[];
    choices?: Choice[];
}

export interface ClassFeatureGroup {
    level: number;
    abilities: Ability[];
    choices?: Choice[];
}

export interface ClassRow {
    slug: string;
    name: string;
    hitDie: 6 | 8 | 10 | 12;
    savingThrows: AbilityKey[];
    proficiencies: {
        armor: string[];
        weapons: string[];
        tools: string[];
        half?: boolean;
        multiclass?: {
            armor: string[];
            weapons: string[];
            skills?: { count: number; from: string[] };
        };
    };
    skillChoices: { count: number; from: SkillKey[] };
    caster: ClassCaster;
    spellcastingAbility: AbilityKey | null;
    features: ClassFeatureGroup[];
    subclassLevel: number;
    subclasses: Array<{
        id: string;
        name: string;
        features: ClassFeatureGroup[];
    }>;
    columns: ClassColumn[];
    spellList?: string;
}

export interface UnitAttackRow {
    name: string;
    type: 'melee' | 'ranged';
    attackBonus: number;
    damageType: string;
    damageDice: string;
    range?: string;
    properties?: string;
    traits?: WeaponTrait[];
}

export interface UnitRow {
    slug: string;
    name: string;
    level: number;
    cr: number;
    armorClass: number;
    maxHp: number;
    speed: number;
    initiative: number;
    strength: number;
    dexterity: number;
    constitution: number;
    intelligence: number;
    wisdom: number;
    charisma: number;
    gridSize: 1 | 2 | 3 | 4;
    multiattack: number;
    legendaryActions: number;
    legendaryResistances: number;
    saveProficiencies: AbilityKey[];
    attacks: UnitAttackRow[];
    abilities: Ability[];
    statblock?: UnitStatblock;
    spellcasting?: UnitSpellcasting;
}

export interface ArtifactRow {
    slug: string;
    name: string;
    description: string;
    rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
    slot:
        | 'weapon'
        | 'range_weapon'
        | 'shield'
        | 'armor'
        | 'ring'
        | 'amulet'
        | 'boots'
        | 'cloak'
        | 'helmet'
        | 'item';
    weapon?: WeaponStats;
    armor?: ArmorStats;
    item?: ItemStats;
    abilities?: Ability[];
}

export interface FeatRow {
    slug: string;
    name: string;
    type: FeatType;
    prerequisite: FeatPrerequisite;
    repeatable: boolean;
    description: string;
    abilities: Ability[];
    choices: Choice[];
}

export interface BackgroundRow {
    slug: string;
    name: string;
    description: string;
    choices: Choice[];
    skillProficiencies: SkillKey[];
    toolProficiencies: string[];
    originFeatId: string;
    equipmentText: string;
}

export interface SrdData {
    'spell-groups': SpellGroupRow[];
    spells: SpellRow[];
    races: RaceRow[];
    classes: ClassRow[];
    feats: FeatRow[];
    backgrounds: BackgroundRow[];
    units: UnitRow[];
    artifacts: ArtifactRow[];
}
