import { z } from 'zod';

import { LinkedToConditionSchema } from './state';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { MAX_DURATION_ROUNDS } from '@/lib/constants/duration';
import { AbilityTargetSchema, DurationSchema, FlatSchema } from '@/lib/utils/abilities/schema/common';
import {
    CONDITION_ENDS_ON,
    CONDITION_KEY_RE,
    CUSTOM_CONDITION_KEY_RE,
    type CustomConditionKey,
} from '@/lib/utils/abilities/schema/kinds';

export const AnyConditionSchema = z.string().regex(CONDITION_KEY_RE);

export const CustomConditionKeySchema = z
    .string()
    .regex(CUSTOM_CONDITION_KEY_RE)
    .refine((k): k is CustomConditionKey => true);

const TallyRoundsSchema = z
    .number()
    .int()
    .min(1)
    .max(MAX_DURATION_ROUNDS)
    .optional();

const SaveTallySchema = z.object({
    successes: z.number().int().min(1).max(5),
    failures: z.number().int().min(1).max(5),
    onFail: z
        .array(
            z.union([
                z.object({
                    condition: z.union([
                        AnyConditionSchema,
                        CustomConditionKeySchema,
                    ]),
                    rounds: TallyRoundsSchema,
                }),
                z.object({
                    leaveMap: z.literal('banish'),
                    rounds: TallyRoundsSchema,
                }),
            ])
        )
        .max(2)
        .optional(),
});

export type SaveTally = z.infer<typeof SaveTallySchema>;

const DamageTypeListSchema = z.array(z.string().min(1).max(30)).max(12);

const BreakableSchema = z.object({
    ac: z.number().int().min(1).max(30),
    hp: z.number().int().min(1).max(999),
    vulnerable: DamageTypeListSchema.optional(),
    immune: DamageTypeListSchema.optional(),
});

export const ApplyConditionSchema = z.object({
    kind: z.literal('applyCondition'),
    condition: z.union([AnyConditionSchema, CustomConditionKeySchema]),
    duration: DurationSchema,
    levels: z.number().int().min(1).max(6).optional(),
    strength: FlatSchema.optional(),
    saveEnds: z
        .object({
            ability: z.enum(ABILITY_KEYS),
            tally: SaveTallySchema.optional(),
            when: z.enum(['noSightOfSource', 'trigger', 'sourceTurnStart']).optional(),
            by: z.literal('action').optional(),
        })
        .optional(),
    percent: z.number().int().min(1).max(100).optional(),
    breakOnDamage: z.boolean().optional(),
    breakOnDamageFrom: z.literal('sourceSide').optional(),
    cureSave: z.enum(ABILITY_KEYS).optional(),
    onlyIfAffected: z.boolean().optional(),
    escapeDc: z
        .union([z.literal(true), z.number().int().min(5).max(30)])
        .optional(),
    endsOn: z.array(z.enum(CONDITION_ENDS_ON)).min(1).max(2).optional(),
    breakable: BreakableSchema.optional(),
    endsMinFeet: z.number().int().min(5).max(600).optional(),
    /** Goes with that condition of the same cast: one save, one end */
    linkedToCondition: LinkedToConditionSchema.optional(),
    target: AbilityTargetSchema.optional(),
});
