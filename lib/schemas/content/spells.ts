import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { SPELL_GROUP_ICON_KEYS } from '@/lib/constants/spells/groups';
import {
    SPELL_NAME_MAX,
    SPELL_RANK_CAP,
} from '@/lib/constants/spells/spells';
import { hexColorSchema, imageLinkField } from '@/lib/schemas/common';
import {
    ComponentFlagsSchema,
    ingredientsConflictWithFlags,
    ingredientsRequireMaterial,
    SpellIngredientsSchema,
} from '@/lib/schemas/content/spell-ingredients';
import { SpellFxSchema } from '@/lib/utils/battle/fx/spell-fx-schema';
import { SpellListsSchema } from '@/lib/utils/common/records/spell-lists-schema';
import { SPELL_EXECUTION_MODES } from '@/lib/utils/spells/model/execution';
import {
    UTILITY_ONLY_ISSUE,
    utilityOnlyKindsAllowed,
} from '@/lib/utils/spells/model/fields/utility-effects';
import {
    RaceModifierSchema,
    SpellCastingTimeSchema,
    SpellCostSchema,
    SpellDiceSchema,
    SpellDieSidesSchema,
    SpellEffectSchema,
    SpellResolutionSchema,
    SpellTargetingSchema,
} from '@/lib/utils/spells/model/schema';

const spellFields = {
    executionMode: z.enum(SPELL_EXECUTION_MODES).optional(),
    name: z.string().min(1).max(SPELL_NAME_MAX),
    level: z.number().int().min(0).max(SPELL_RANK_CAP),
    groupId: z.string().nullable(),
    icon: imageLinkField(),
    description: z.string().nullable(),
    appearanceDescription: z.string().nullable(),
    cost: SpellCostSchema,
    casting: SpellCastingTimeSchema.nullable().optional(),
    dice: SpellDiceSchema,
    targeting: SpellTargetingSchema,
    resolution: SpellResolutionSchema,
    spellEffects: z.array(SpellEffectSchema).max(LIST_LIMITS.parts),
    raceModifiers: z.array(RaceModifierSchema).max(LIST_LIMITS.parts),
    stackable: z.boolean(),
    maxStacks: z.number().int().min(1).max(10).nullable(),
    concentration: z.boolean(),
    ritual: z.boolean(),
    dieSides: SpellDieSidesSchema.nullable(),
    upcastDice: z.number().int().min(0).max(10).nullable(),
    upcastTargets: z.number().int().min(0).max(10).nullable(),
    addAbilityMod: z.boolean().nullable(),
    fixedDice: z.boolean().nullable(),
    damageBonus: z.number().int().min(-20).max(40).nullable(),
    fx: SpellFxSchema.describe('Visual effect of the spell on the battle map')
        .nullable()
        .optional(),
    lists: SpellListsSchema.describe('Class spell-list tags (Wizard, Cleric…)'),
    ingredients: SpellIngredientsSchema.describe('Tracked material components'),
    componentFlags: ComponentFlagsSchema.describe(
        'V/S/M component flags'
    ).nullable(),
};

const ingredientsIssue = {
    message: 'spells.ingredients.needsMaterial',
    path: ['componentFlags'],
};

export const createSpellSchema = z
    .object({
        ...spellFields,
        level: z.number().int().min(0).max(SPELL_RANK_CAP).default(1),
        groupId: spellFields.groupId.optional(),
        description: spellFields.description.optional(),
        appearanceDescription: spellFields.appearanceDescription.optional(),
        cost: spellFields.cost.default('action'),
        dice: spellFields.dice.default(0),
        targeting: spellFields.targeting.default({ kind: 'enemy' }),
        resolution: spellFields.resolution.default({ kind: 'auto' }),
        spellEffects: spellFields.spellEffects.default([]),
        raceModifiers: spellFields.raceModifiers.default([]),
        stackable: spellFields.stackable.default(false),
        maxStacks: spellFields.maxStacks.optional(),
        concentration: spellFields.concentration.default(false),
        ritual: spellFields.ritual.default(false),
        dieSides: spellFields.dieSides.optional(),
        upcastDice: spellFields.upcastDice.optional(),
        upcastTargets: spellFields.upcastTargets.optional(),
        addAbilityMod: spellFields.addAbilityMod.optional(),
        fixedDice: spellFields.fixedDice.optional(),
        damageBonus: spellFields.damageBonus.optional(),
        lists: spellFields.lists.optional(),
        ingredients: spellFields.ingredients.default([]),
        componentFlags: spellFields.componentFlags.optional(),
    })
    .refine(ingredientsRequireMaterial, ingredientsIssue)
    .refine(
        (d) =>
            utilityOnlyKindsAllowed({
                executionMode: d.executionMode ?? 'native',
                effects: d.spellEffects,
            }),
        UTILITY_ONLY_ISSUE
    );

export type CreateSpellInput = z.infer<typeof createSpellSchema>;

export const updateSpellSchema = z
    .object(spellFields)
    .partial()
    .refine(ingredientsConflictWithFlags, ingredientsIssue)
    .refine(
        (d) =>
            d.executionMode === undefined ||
            utilityOnlyKindsAllowed({
                executionMode: d.executionMode,
                effects: d.spellEffects,
            }),
        UTILITY_ONLY_ISSUE
    );

export type UpdateSpellInput = z.infer<typeof updateSpellSchema>;

export const createSpellGroupSchema = z.object({
    name: z.string().min(1).max(SPELL_NAME_MAX),
    color: hexColorSchema().nullable().optional(),
    icon: z.enum(SPELL_GROUP_ICON_KEYS).nullable().optional(),
});

export const updateSpellGroupSchema = z.object({
    name: z.string().min(1).max(SPELL_NAME_MAX).optional(),
    color: hexColorSchema().nullable().optional(),
    icon: z.enum(SPELL_GROUP_ICON_KEYS).nullable().optional(),
});

export const deleteSpellsByLevelSchema = z.object({
    level: z.number().int().min(0).max(SPELL_RANK_CAP),
    spellIds: z.array(z.string().min(1).max(200)).min(1).max(5000),
});

export type DeleteSpellsByLevelInput = z.infer<
    typeof deleteSpellsByLevelSchema
>;
