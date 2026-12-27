import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { RULES_EDITIONS } from '@/lib/constants/rules';
import { UnitGroupAppearancesSchema } from '@/lib/schemas/content/unit-groups';
import { StaticEffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import {
    CONDITION_KEYS,
    CUSTOM_CONDITION_KEY_RE,
} from '@/lib/utils/abilities/schema/kinds';
import { ActionBudgetsShape } from '@/lib/utils/rules/action-budgets/schema';
import { MagicLayersShape } from '@/lib/utils/rules/magic-layers/schema';
import {
    CustomMechanicSchema,
    MAX_MECHANICS,
    ownMechanics,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { READY_MECHANIC_IDS } from '@/lib/utils/rules/mechanics/ready/ids';
import { READY_SCALE_IDS } from '@/lib/utils/rules/scales/ready/ids';
import {
    MAX_SCALES,
    ownScales,
    ScaleSchema,
} from '@/lib/utils/rules/scales/schema';
import { RULE_SYSTEM_KEYS } from '@/lib/utils/rules/systems/meta';

export const INITIATIVE_ORDER_MESSAGE = 'rules.validation.initiativeOrder';

export const CRITICALS_ORDER_MESSAGE = 'rules.validation.criticalsOrder';

export const MECHANIC_IDS_MESSAGE = 'rules.validation.mechanicIds';

const MECHANIC_LIMIT_MESSAGE = 'rules.validation.mechanicLimit';

const hasUniqueMarks = (list: readonly { id: string; ready?: string }[]) => {
    const marks = list.flatMap((m) => m.ready ?? []);

    return (
        new Set(list.map((m) => m.id)).size === list.length &&
        new Set(marks).size === marks.length
    );
};

const SCALE_LIMIT_MESSAGE = 'rules.validation.scaleLimit';

export const SCALE_IDS_MESSAGE = 'rules.validation.scaleIds';

export const UNKNOWN_SYSTEM_MESSAGE = 'rules.validation.unknownSystem';

export const MAX_CONDITIONS = 50;

export const CustomConditionSchema = z.object({
    key: z.string().regex(CUSTOM_CONDITION_KEY_RE),
    name: z.string().min(1).max(60),
    description: z.string().max(2000),
    markers: z.array(z.enum(CONDITION_KEYS)).max(10),
    abilityEffects: z.array(StaticEffectSchema).max(10).optional(),
});

export const sectionSchemas = {
    criticals: z.strictObject({
        critOn: z.number().int().min(2).max(20),
        fumbleOn: z.number().int().min(0).max(5),
        effects: z.boolean(),
        doubleDice: z.boolean(),
        disabledSuccess: z.array(z.string()).max(LIST_LIMITS.refs),
        disabledFail: z.array(z.string()).max(LIST_LIMITS.refs),
    }),
    formulas: z.strictObject({
        saveDcBase: z.number().int().min(0).max(20),
        proficiencyBase: z.number().int().min(0).max(10),
        proficiencyEvery: z.number().int().min(1).max(20),
    }),
    initiative: z.strictObject({
        heroMin: z.number().int().min(0).max(50),
        heroMax: z.number().int().min(0).max(50),
        mode: z.enum(['roll', 'static']),
    }),
    defaultAttacks: z.strictObject({
        meleeName: z.string().trim().min(1).max(60),
        rangedName: z.string().trim().min(1).max(60),
        weaponName: z.string().trim().min(1).max(60),
        rangedEnabled: z.boolean().optional(),
    }),
    saves: z.strictObject({ proficiency: z.boolean() }),
    concentration: z.strictObject({
        enabled: z.boolean(),
        dcCap: z.number().int().min(10).max(99).nullable(),
        rageBreaks: z.boolean().optional(),
    }),
    conditions: z.strictObject({
        enabled: z.boolean(),
        exhaustion: z.enum(RULES_EDITIONS),
        custom: z.array(CustomConditionSchema).max(MAX_CONDITIONS).optional(),
    }),
    actions: z.strictObject({
        enabled: z.boolean(),
        variant: z.enum(RULES_EDITIONS),
    }),
    classes: z.strictObject({ enabled: z.boolean() }),
    outOfCombat: z.strictObject({
        persistResources: z.boolean(),
        longRestHitDice: z.enum(['half', 'all']),
        xp: z.boolean(),
    }),
    encounters: z.strictObject({
        balance: z.enum(['fair', 'xp']),
        unitGroups: UnitGroupAppearancesSchema.optional(),
        edition: z.enum(RULES_EDITIONS),
        autoXp: z.boolean(),
    }),
    items: z.strictObject({
        enabled: z.boolean(),
        attunementLimit: z.number().int().min(1).max(10),
    }),
    customMechanics: z.strictObject({
        // on the item, so a stored list with a repeated id is salvaged instead of dropped
        list: z
            .array(CustomMechanicSchema)
            .max(MAX_MECHANICS + READY_MECHANIC_IDS.length)
            .refine((list) => ownMechanics(list).length <= MAX_MECHANICS, {
                message: MECHANIC_LIMIT_MESSAGE,
            })
            .refine(hasUniqueMarks, { message: MECHANIC_IDS_MESSAGE }),
        /** Ready mechanics the campaign already got: a deleted one does not come back */
        seeded: z
            .array(z.enum(READY_MECHANIC_IDS))
            .max(READY_MECHANIC_IDS.length)
            .optional(),
    }),
    scales: z.strictObject({
        // on the item, so a stored list with a repeated id is salvaged instead of dropped
        list: z
            .array(ScaleSchema)
            .max(MAX_SCALES + READY_SCALE_IDS.length)
            .refine((list) => ownScales(list).length <= MAX_SCALES, {
                message: SCALE_LIMIT_MESSAGE,
            })
            .refine(hasUniqueMarks, { message: SCALE_IDS_MESSAGE }),
        /** Ready scales the campaign already got: a deleted one does not come back */
        seeded: z
            .array(z.enum(READY_SCALE_IDS))
            .max(READY_SCALE_IDS.length)
            .optional(),
    }),
    spellIngredients: z.strictObject({
        enabled: z.boolean(),
        autoPay: z.boolean(),
    }),
    magicLayers: MagicLayersShape,
    actionBudgets: ActionBudgetsShape,
    system: z.strictObject({
        key: z.enum(RULE_SYSTEM_KEYS as [string, ...string[]], {
            message: UNKNOWN_SYSTEM_MESSAGE,
        }),
        modules: z
            .array(z.string())
            .max(LIST_LIMITS.refs)
            .transform((ids) => [...new Set(ids)].sort())
            .optional(),
    }),
};

export type CoreRuleset = {
    [K in keyof typeof sectionSchemas]: z.output<(typeof sectionSchemas)[K]>;
};

/** Sections owned by a system add themselves here through module augmentation */
export interface RulesetExtensions {}

/** Items a module adds to `actions` declare themselves here through module augmentation (absent while the module is off) */
export interface ActionsRulesExtensions {}

/** Items a module adds to `outOfCombat` declare themselves here through module augmentation (absent while the module is off) */
export interface OutOfCombatRulesExtensions {}

/** The mapped form keeps the implicit index signature that an interface would lose (JSON columns, `Record<string, unknown>` readers) */
export type Ruleset = CoreRuleset & {
    [K in keyof RulesetExtensions]: RulesetExtensions[K];
} & {
    actions: { [K in keyof ActionsRulesExtensions]: ActionsRulesExtensions[K] };
} & {
    outOfCombat: {
        [K in keyof OutOfCombatRulesExtensions]: OutOfCombatRulesExtensions[K];
    };
};
