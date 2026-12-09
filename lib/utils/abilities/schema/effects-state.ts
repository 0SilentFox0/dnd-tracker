import { z } from 'zod';

import { AbilityTargetSchema, AmountSchema, DurationSchema } from './common';
import {
    CONDITION_KEY_RE,
    CUSTOM_CONDITION_KEY_RE,
    DOT_TICKS,
} from './kinds';

const target = { target: AbilityTargetSchema.optional() };

export const HealSchema = z.object({
    kind: z.literal('heal'),
    amount: AmountSchema,
    revive: z.boolean().optional(),
    unlessDamagedBy: z.array(z.string().min(1)).min(1).optional(),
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
