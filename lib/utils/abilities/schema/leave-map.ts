import { z } from 'zod';

import { AbilityTargetSchema, AmountSchema, DurationSchema } from './common';
import { LEAVE_MAP_MODES } from './kinds';

import { ABILITY_KEYS } from '@/lib/constants/abilities';

export const LEAVE_MAP_CONDITIONS = ['blinded', 'restrained'] as const;

export const LeaveMapSchema = z.object({
    kind: z.literal('leaveMap'),
    mode: z.enum(LEAVE_MAP_MODES),
    duration: DurationSchema,
    escape: z
        .object({
            ability: z.enum(ABILITY_KEYS),
            dc: z.number().int().min(5).max(30),
        })
        .optional(),
    dot: z
        .object({
            amount: AmountSchema,
            damageType: z.string().min(1),
            tick: z.literal('sourceTurnStart').optional(),
        })
        .optional(),
    regurgitate: z
        .object({
            damage: z.number().int().min(1).max(500),
            dc: z.number().int().min(5).max(30),
            feet: z.number().int().min(5).max(30).multipleOf(5),
        })
        .optional(),
    conditions: z.array(z.enum(LEAVE_MAP_CONDITIONS)).min(1).max(2).optional(),
    maxHeld: z.number().int().min(1).max(6).optional(),
    target: AbilityTargetSchema.optional(),
});
