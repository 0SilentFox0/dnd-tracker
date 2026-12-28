import type { SpellFx } from '@/lib/utils/battle/fx/spells';
import type {
    ComponentFlags,
    SpellIngredient,
} from '@/lib/utils/spells/ingredients/types';
import type { SpellExecutionMode } from '@/lib/utils/spells/model/execution';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import type {
    RaceModifier,
    SpellCastingTime,
    SpellCost,
    SpellDefinition,
    SpellResolution,
    SpellTargeting,
} from '@/lib/utils/spells/model/schema';
import type { IdName } from '@/types/common';

export type {
    RaceModifier,
    SpellCastingTime,
    SpellCost,
    SpellDefinition,
    SpellMagic,
    SpellResolution,
    SpellTargeting,
} from '@/lib/utils/spells/model/schema';

/** A spell as pickers and grants refer to it */
export interface SpellRef {
    id: string;
    name: string;
    level: number;
    lists: string[];
    icon?: string | null;
}

export type SpellGroupRef = IdName & {
    color?: string | null;
    icon?: string | null;
};

export interface Spell {
    executionMode?: SpellExecutionMode;
    id: string;
    name: string;
    level: number;
    description: string | null;
    groupId: string | null;
    icon: string | null;
    appearanceDescription?: string | null;
    dice: number;
    cost: string;
    casting?: SpellCastingTime | null;
    targeting: unknown;
    resolution: unknown;
    spellEffects: unknown;
    raceModifiers: unknown;
    stackable?: boolean;
    maxStacks?: number | null;
    concentration?: boolean;
    ritual?: boolean;
    dieSides?: number | null;
    upcastDice?: number | null;
    upcastTargets?: number | null;
    addAbilityMod?: boolean | null;
    fixedDice?: boolean | null;
    damageBonus?: number | null;
    spellGroup?: SpellGroupRef | null;
    fx?: unknown;
    lists?: string[];
    ingredients?: SpellIngredient[];
    componentFlags?: ComponentFlags | null;
    components?: string | null;
}

export interface SpellGroup {
    id: string;
    name: string;
    color?: string | null;
    icon?: string | null;
}

export interface SpellFormData {
    executionMode?: SpellExecutionMode;
    name: string;
    level: number;
    groupId: string | null;
    icon: string | null;
    description: string | null;
    appearanceDescription: string | null;
    cost: SpellCost;
    casting?: SpellCastingTime;
    dice: number;
    targeting: SpellTargeting;
    resolution: SpellResolution;
    spellEffects: SpellEffect[];
    raceModifiers: RaceModifier[];
    stackable: boolean;
    maxStacks: number | null;
    concentration?: boolean;
    ritual?: boolean;
    dieSides?: number | null;
    upcastDice?: number | null;
    upcastTargets?: number | null;
    addAbilityMod?: boolean;
    fixedDice?: boolean;
    damageBonus?: number | null;
    fx: SpellFx;
    lists?: string[];
    ingredients?: SpellIngredient[];
    componentFlags?: ComponentFlags | null;
    components?: string | null;
}

/** Columns `readSpellDefinition` needs to rebuild a spell for a dry-run cast (battle-effect preview). */
export interface SpellRules {
    executionMode?: SpellExecutionMode;
    dice?: number;
    cost?: SpellCost;
    casting?: SpellCastingTime | null;
    targeting?: SpellTargeting;
    resolution?: SpellResolution;
    spellEffects?: SpellEffect[];
    stackable?: boolean;
    maxStacks?: number | null;
    concentration?: boolean;
    ritual?: boolean;
    dieSides?: SpellDefinition['dieSides'];
    upcastDice?: number;
    upcastTargets?: number;
    addAbilityMod?: boolean;
    fixedDice?: boolean;
    damageBonus?: number;
}

export type BookSpell = SpellRules & {
    id: string;
    name: string;
    level: number;
    description?: string | null;
    appearanceDescription?: string | null;
    icon?: string | null;
    spellGroup?: SpellGroupRef | null;
    fx?: SpellFx | null;
    grantKey?: string;
    hostSpellId?: string;
    ingredients?: SpellIngredient[];
    componentFlags?: ComponentFlags | null;
    components?: string | null;
};
