import { z } from 'zod';

import { SUMMON_COUNT_BOUNDS } from '@/lib/constants/spells/spells';
import { withCast } from '@/lib/utils/abilities/schema/cast-value';
import { DurationSchema } from '@/lib/utils/abilities/schema/common';

export const SummonScalingSchema = z
    .object({
        hp: z.string().max(80).optional(),
        ac: z.string().max(80).optional(),
        attackBonus: z.string().max(80).optional(),
        damage: z.string().max(80).optional(),
        attacks: z.string().max(80).optional(),
    })
    .strict();

export type SummonScaling = z.infer<typeof SummonScalingSchema>;

export const SummonSchema = z
    .object({
        kind: z.literal('summon'),
        group: z.string().min(1).optional(),
        tier: z.number().int().min(1).max(7).optional(),
        unitId: z.string().min(1).optional(),
        at: z.literal('target').optional(),
        count: withCast(
            z
                .number()
                .int()
                .min(SUMMON_COUNT_BOUNDS[0])
                .max(SUMMON_COUNT_BOUNDS[1])
        ).optional(),
        scaling: SummonScalingSchema.optional(),
        duration: DurationSchema.optional(),
        startCondition: z.string().min(1).optional(),
        endsWithCaster: z.literal(true).optional(),
    })
    .refine((e) => !!e.unitId || (!!e.group && e.tier !== undefined), {
        message: 'abilities.validation.needUnitOrGroup',
    });
