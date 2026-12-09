import { z } from 'zod';

import { flagBase } from './flag-base';

export const SPELL_FLAG_SCHEMAS = [
    z.object({
        ...flagBase,
        flag: z.literal('spellImmunity'),
        spellIds: z.array(z.string().min(1)).min(1).optional(),
        maxLevel: z.number().int().min(0).max(9).optional(),
        upcastLevel: z.literal(true).optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('spellFailure'),
        percent: z.number().int().min(1).max(100),
        somaticOnly: z.literal(true).optional(),
    }),
] as const;
