import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { DC_CAP } from '@/lib/constants/system-limits';
import { AbilityTargetSchema, AmountSchema, DurationSchema } from '@/lib/utils/abilities/schema/common';
import {
    CONDITION_KEY_RE,
    CUSTOM_CONDITION_KEY_RE,
    DICE_RE,
    DOT_TICKS,
} from '@/lib/utils/abilities/schema/kinds';
import { skillKeySchema } from '@/lib/utils/rules/systems/skill-key-schema';

const target = { target: AbilityTargetSchema.optional() };

export const HealSchema = z.object({
    kind: z.literal('heal'),
    amount: AmountSchema,
    revive: z.boolean().optional(),
    unlessDamagedBy: z.array(z.string().min(1)).max(LIST_LIMITS.refs).min(1).optional(),
    upcastAmount: z.number().int().min(1).max(100).optional(),
    pool: z.literal(true).optional(),
    ...target,
});

export const LinkedToConditionSchema = z.union([
    z.literal(true),
    z.string().regex(CONDITION_KEY_RE),
    z.string().regex(CUSTOM_CONDITION_KEY_RE),
]);

export const DotSchema = z.object({
    kind: z.literal('dot'),
    damagePerRound: AmountSchema,
    damageType: z.string().min(1),
    duration: DurationSchema,
    linkedToCondition: LinkedToConditionSchema.optional(),
    tick: z.enum(DOT_TICKS).optional(),
    endCheck: z
        .object({
            skill: skillKeySchema,
            dc: z.number().int().min(1).max(DC_CAP),
        })
        .optional(),
    ...target,
});

export const HotSchema = z.object({
    kind: z.literal('hot'),
    healPerRound: AmountSchema,
    temp: z.literal(true).optional(),
    duration: DurationSchema,
    ...target,
});

export const CleanseSchema = z.object({
    kind: z.literal('cleanse'),
    includeConditions: z.boolean().optional(),
    includeBuffs: z.boolean().optional(),
    conditions: z.array(z.string().regex(CONDITION_KEY_RE)).min(1).max(6).optional(),
    spellIds: z.array(z.string().min(1)).min(1).max(10).optional(),
    exhaustion: z.literal(1).optional(),
    reductions: z.literal(true).optional(),
    ...target,
});

export const EffectMatchSchema = z.union([
    z.literal('grant'),
    z
        .object({
            condition: z.string().min(1).optional(),
            markId: z.string().min(1).optional(),
        })
        .refine((m) => !!m.condition || !!m.markId),
]);

export type EffectMatch = z.infer<typeof EffectMatchSchema>;

export const EndEffectSchema = z.object({
    kind: z.literal('endEffect'),
    target: AbilityTargetSchema,
    match: EffectMatchSchema,
});

const delayField = z
    .number({
        error: (iss) =>
            iss.input === undefined ? 'validation.spellDelayPair' : undefined,
    })
    .int()
    .min(5)
    .max(120)
    .multipleOf(5);

export const DealDamageSchema = z.object({
    kind: z.literal('dealDamage'),
    amount: AmountSchema,
    damageType: z.string().min(1).optional(),
    killIfHpAtMost: z.number().int().min(1).max(10000).optional(),
    falloff: z.array(z.number().min(0).max(100)).max(LIST_LIMITS.parts).min(1).optional(),
    byDistance: z
        .array(
            z.object({
                maxFeet: z.number().int().min(5).max(600).multipleOf(5),
                dice: z.string().regex(DICE_RE),
            })
        )
        .min(2)
        .max(6)
        .refine(
            (r) => r.every((x, i) => i === 0 || x.maxFeet > r[i - 1].maxFeet),
            { message: 'abilities.validation.distanceMustGrow' }
        )
        .optional(),
    delayIfBeyond: z
        .object({ feet: delayField, perRoundFeet: delayField })
        .optional(),
    fall: z.literal(true).optional(),
    ...target,
});
