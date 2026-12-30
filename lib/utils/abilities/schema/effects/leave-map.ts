import { z } from 'zod';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { DC_CAP } from '@/lib/constants/system-limits';
import {
    AbilityTargetSchema,
    AmountSchema,
    DurationSchema,
} from '@/lib/utils/abilities/schema/common';
import {
    LEAVE_MAP_CONDITIONS,
    LEAVE_MAP_MODES,
} from '@/lib/utils/abilities/schema/kinds';

export const LeaveMapSchema = z.object({
    kind: z.literal('leaveMap'),
    mode: z.enum(LEAVE_MAP_MODES),
    duration: DurationSchema,
    escape: z
        .object({
            ability: z.enum(ABILITY_KEYS),
            dc: z.number().int().min(1).max(DC_CAP),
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
            dc: z.number().int().min(1).max(DC_CAP),
            feet: z.number().int().min(5).max(30).multipleOf(5),
        })
        .optional(),
    conditions: z.array(z.enum(LEAVE_MAP_CONDITIONS)).min(1).max(2).optional(),
    maxHeld: z.number().int().min(1).max(6).optional(),
    target: AbilityTargetSchema.optional(),
});
