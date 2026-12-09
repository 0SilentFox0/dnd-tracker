import { z } from 'zod';

import { AbilityTargetSchema, AmountSchema, DurationSchema } from './common';

const target = { target: AbilityTargetSchema.optional() };

export const HealSchema = z.object({
    kind: z.literal('heal'),
    amount: AmountSchema,
    revive: z.boolean().optional(),
    unlessDamagedBy: z.array(z.string().min(1)).min(1).optional(),
    ...target,
});

export const DotSchema = z.object({
    kind: z.literal('dot'),
    damagePerRound: AmountSchema,
    damageType: z.string().min(1),
    duration: DurationSchema,
    linkedToCondition: z.literal(true).optional(),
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
