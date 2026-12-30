import { z } from 'zod';

import {
    BerserkSchema,
    BreakConcentrationSchema,
    CharmSchema,
    ForcedActionSchema,
    GrantActionSchema,
    GuardSchema,
    HelpSchema,
    ManeuverSchema,
    MovementModeSchema,
} from './action';
import { target, timed } from './base';
import { ApplyConditionSchema } from './condition';
import { LeaveMapSchema } from './leave-map';
import { DamageBonusSchema, ModifyStatSchema } from './modifier';
import { PushSchema } from './push';
import { ChangeScaleSchema } from './scale';
import {
    ChangeManaSchema,
    DrainSpellSlotSchema,
    RestoreSpellSlotLevelsSchema,
    RestoreSpellSlotSchema,
} from './spell-slot';
import {
    CleanseSchema,
    DealDamageSchema,
    DotSchema,
    EffectMatchSchema,
    EndEffectSchema,
    HealSchema,
    HotSchema,
} from './state';
import { SummonSchema } from './summon';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import {
    AbilityTargetSchema,
    AmountSchema,
    DurationSchema,
    FlatSchema,
    ScaleIdSchema,
} from '@/lib/utils/abilities/schema/common';
import { ConditionSchema } from '@/lib/utils/abilities/schema/conditions';
import { FlagSchema } from '@/lib/utils/abilities/schema/flags/flag';
import { DICE_RE } from '@/lib/utils/abilities/schema/kinds';
import { MODULE_EFFECT_SCHEMAS } from '@/lib/utils/abilities/schema/module-effects';
import { SYSTEM_EFFECT_SCHEMAS, type SystemEffect } from '@/lib/utils/abilities/schema/system-effects';

export { AnyConditionSchema, CustomConditionKeySchema, type SaveTally } from './condition';
export { type SummonScaling, SummonScalingSchema } from './summon';
export {
    type AnyConditionKey,
    BAKED_STATS,
    CONDITION_KEY_RE,
    CONDITION_KEYS,
    type ConditionImmunityKey,
    type CustomConditionKey,
    DYNAMIC_STATS,
    isBakedStat,
    isStaticEffect,
    STAT_KEYS,
    type StatKey,
    TIMED_STATS,
} from '@/lib/utils/abilities/schema/kinds';

const NoteSchema = z.object({
    kind: z.literal('note'),
    text: z.string().min(1),
});

const TempHpSchema = z.object({
    kind: z.literal('tempHp'),
    amount: AmountSchema,
    upcastAmount: z.number().int().min(1).max(100).optional(),
    ...target,
});

const RemoveMarkSchema = z.object({
    kind: z.literal('removeMark'),
    markId: z.string().min(1),
    ...target,
});

export { type EffectMatch,EffectMatchSchema } from './state';

const RepeatSaveSchema = z.object({
    kind: z.literal('repeatSave'),
    target: AbilityTargetSchema,
    match: EffectMatchSchema,
});

const RaiseDeadSchema = z.object({
    kind: z.literal('raiseDead'),
    hpPercent: z.number().int().min(1).max(100),
    ...target,
});

const MaxHpBoostSchema = z
    .object({
        kind: z.literal('maxHpBoost'),
        amount: AmountSchema,
        upcastAmount: z.number().int().min(1).max(100).optional(),
        reduce: z.literal(true).optional(),
        fromDamageDealt: z.literal(true).optional(),
        duration: DurationSchema.optional(),
        ...target,
    })
    .refine(
        (e) =>
            e.reduce === true ||
            (e.fromDamageDealt === undefined && e.duration === undefined),
        {
            message: 'abilities.validation.reduceOnly',
            path: ['reduce'],
        }
    );

const CopySpellBuffsSchema = z.object({
    kind: z.literal('copySpellBuffs'),
    ...target,
});

const MarkSchema = z.object({
    kind: z.literal('mark'),
    markId: z.string().min(1),
    positive: z.boolean().optional(),
    duration: DurationSchema,
    amount: AmountSchema.optional(),
    ...target,
});

const EmitLightSchema = z.object({
    kind: z.literal('emitLight'),
    bright: z.number().int().min(0).max(120),
    dim: z.number().int().min(0).max(120),
    ...timed,
});

export const BASE_EFFECTS = [
    ModifyStatSchema,
    DamageBonusSchema,
    FlagSchema,
    NoteSchema,
    GrantActionSchema,
    DealDamageSchema,
    HealSchema,
    TempHpSchema,
    DotSchema,
    HotSchema,
    BerserkSchema,
    CharmSchema,
    ApplyConditionSchema,
    RestoreSpellSlotSchema,
    RestoreSpellSlotLevelsSchema,
    DrainSpellSlotSchema,
    ChangeManaSchema,
    CleanseSchema,
    MarkSchema,
    RemoveMarkSchema,
    CopySpellBuffsSchema,
    GuardSchema,
    SummonSchema,
    RaiseDeadSchema,
    MaxHpBoostSchema,
    ManeuverSchema,
    HelpSchema,
    PushSchema,
    MovementModeSchema,
    EmitLightSchema,
    LeaveMapSchema,
    RepeatSaveSchema,
    EndEffectSchema,
    ForcedActionSchema,
    BreakConcentrationSchema,
    ChangeScaleSchema,
    ...MODULE_EFFECT_SCHEMAS,
] as const;

const ExtraTurnSchema = z.object({
    kind: z.literal('extraTurn'),
    ...target,
});

const StrikeBackSchema = z.object({
    kind: z.literal('strikeBack'),
    usesReaction: z.boolean(),
});

const FreeStrikeSchema = z.object({
    kind: z.literal('freeStrike'),
    usesReaction: z.boolean(),
});

/** Kinds of abilities only: a spell has no such effect at its top level */
export const ABILITY_ONLY_EFFECTS = [
    ExtraTurnSchema,
    StrikeBackSchema,
    FreeStrikeSchema,
] as const;

export const StaticEffectSchema = z.discriminatedUnion('kind', [
    ModifyStatSchema,
    DamageBonusSchema,
    FlagSchema,
]);

// check and the ability-only kinds are runtime members, like the system kinds (see AnyEffect)
const spellCompatible = (list: readonly unknown[]) =>
    list as unknown as typeof BASE_EFFECTS;

export const NonRandomEffectSchema = z.discriminatedUnion('kind', [
    ...spellCompatible([...BASE_EFFECTS, ...ABILITY_ONLY_EFFECTS]),
]);

export const RandomOfSchema = z
    .object({
        kind: z.literal('randomOf'),
        options: z.array(NonRandomEffectSchema).max(LIST_LIMITS.parts).min(2),
        weights: z.array(z.number().int().min(1).max(20)).max(LIST_LIMITS.parts).optional(),
        perTarget: z.literal(true).optional(),
    })
    .refine((e) => !e.weights || e.weights.length === e.options.length, {
        path: ['weights'],
        message: 'abilities.validation.weightsLength',
    });

export const WhenSchema = z.object({
    kind: z.literal('when'),
    if: ConditionSchema,
    then: z.array(NonRandomEffectSchema).min(1).max(4),
    else: z.array(NonRandomEffectSchema).max(4).optional(),
    ...target,
});

// the limits of a hand-entered roll in `checkRollSchema`
function canBeEntered(dice: string): boolean {
    const [count, size] = dice.split(/[d+-]/).map(Number);

    return count >= 1 && count <= 100 && size >= 1 && size <= 1000;
}

export const CheckSchema = z
    .object({
        kind: z.literal('check'),
        dice: z
            .string()
            .regex(DICE_RE)
            .refine(canBeEntered, 'abilities.validation.checkDice'),
        bonus: FlatSchema.optional(),
        atLeast: FlatSchema,
        success: z.array(NonRandomEffectSchema).max(4),
        failure: z.array(NonRandomEffectSchema).max(4).optional(),
        /** Run only where the base has degrees; empty leaves the plain branch of the same side */
        criticalSuccess: z.array(NonRandomEffectSchema).max(4).optional(),
        criticalFailure: z.array(NonRandomEffectSchema).max(4).optional(),
        /** Whose check it is: the label of the window and the address of `checkResolved` */
        scale: ScaleIdSchema.optional(),
        ...target,
    })
    .refine(
        (e) =>
            e.success.length > 0 ||
            !!e.failure?.length ||
            !!e.criticalSuccess?.length ||
            !!e.criticalFailure?.length,
        {
        path: ['success'],
        message: 'abilities.validation.checkEmpty',
    }
    );

export const BaseEffectSchema = z.discriminatedUnion('kind', [
    ...BASE_EFFECTS,
    RandomOfSchema,
    WhenSchema,
]);

// system kinds exist at runtime only: the static Effect type stays the spell-compatible base union (see AnyEffect)
export const RUNTIME_EFFECTS = spellCompatible([
    ...BASE_EFFECTS,
    ...SYSTEM_EFFECT_SCHEMAS,
]);

export const EffectSchema: typeof BaseEffectSchema = z.discriminatedUnion(
    'kind',
    [
        ...spellCompatible([
            ...RUNTIME_EFFECTS,
            ...ABILITY_ONLY_EFFECTS,
            CheckSchema,
        ]),
        RandomOfSchema,
        WhenSchema,
    ]
);

export type Effect = z.infer<typeof BaseEffectSchema>;

export type CheckEffect = z.infer<typeof CheckSchema>;

export type ExtraTurnEffect = z.infer<typeof ExtraTurnSchema>;

/** Kinds a spell never holds at its top level; `Effect` stays spell-compatible */
export type StrikeBackEffect = z.infer<typeof StrikeBackSchema>;

export type FreeStrikeEffect = z.infer<typeof FreeStrikeSchema>;

export type AbilityOnlyEffect =
    | CheckEffect
    | ExtraTurnEffect
    | StrikeBackEffect
    | FreeStrikeEffect;

export type AnyEffect = Effect | SystemEffect | AbilityOnlyEffect;

export type NonRandomEffect = z.infer<typeof NonRandomEffectSchema>;

export type EffectKind = AnyEffect['kind'];

export type StaticEffect = Extract<
    Effect,
    { kind: 'modifyStat' | 'damageBonus' | 'flag' }
>;

export type FlagEffect = Extract<Effect, { kind: 'flag' }>;

export type FlagKey = FlagEffect['flag'];
