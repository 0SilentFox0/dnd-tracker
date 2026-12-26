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
import {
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
import { AbilityTargetSchema, AmountSchema, DurationSchema } from '@/lib/utils/abilities/schema/common';
import { ConditionSchema } from '@/lib/utils/abilities/schema/conditions';
import { FlagSchema } from '@/lib/utils/abilities/schema/flags/flag';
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
    ...MODULE_EFFECT_SCHEMAS,
] as const;

export const StaticEffectSchema = z.discriminatedUnion('kind', [
    ModifyStatSchema,
    DamageBonusSchema,
    FlagSchema,
]);

export const NonRandomEffectSchema = z.discriminatedUnion('kind', [
    ...BASE_EFFECTS,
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

export const BaseEffectSchema = z.discriminatedUnion('kind', [
    ...BASE_EFFECTS,
    RandomOfSchema,
    WhenSchema,
]);

// system kinds exist at runtime only: the static Effect type stays the spell-compatible base union (see AnyEffect)
export const RUNTIME_EFFECTS = [
    ...BASE_EFFECTS,
    ...SYSTEM_EFFECT_SCHEMAS,
] as unknown as typeof BASE_EFFECTS;

export const EffectSchema: typeof BaseEffectSchema = z.discriminatedUnion(
    'kind',
    [...RUNTIME_EFFECTS, RandomOfSchema, WhenSchema]
);

export type Effect = z.infer<typeof BaseEffectSchema>;

export type AnyEffect = Effect | SystemEffect;

export type NonRandomEffect = z.infer<typeof NonRandomEffectSchema>;

export type EffectKind = AnyEffect['kind'];

export type StaticEffect = Extract<
    Effect,
    { kind: 'modifyStat' | 'damageBonus' | 'flag' }
>;

export type FlagEffect = Extract<Effect, { kind: 'flag' }>;

export type FlagKey = FlagEffect['flag'];
