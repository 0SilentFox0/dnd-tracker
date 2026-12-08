import { z } from 'zod';

import { WFRP_CONDITION_KEYS } from '@/systems/wfrp/constants/conditions';

export const WfrpConditionGuardSchema = z
    .strictObject({
        kind: z.literal('wfrpConditionGuard'),
        condition: z.enum(WFRP_CONDITION_KEYS),
        reduce: z.number().int().min(1).max(2).optional(),
        per: z.enum(['encounter', 'always']).optional(),
        testSkill: z.string().min(1).optional(),
    })
    .refine((e) => e.reduce !== undefined || e.testSkill !== undefined, {
        message: 'abilities.validation.wfrpConditionGuardEmpty',
    });

export const WFRP_TALENT_EFFECT_SCHEMAS = [WfrpConditionGuardSchema] as const;
