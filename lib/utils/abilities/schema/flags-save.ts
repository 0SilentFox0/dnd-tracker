import { z } from 'zod';

import { flagBase } from './flag-base';
import { CONDITION_KEY_RE, SAVE_SOURCE_TAGS } from './kinds';

import { ABILITY_KEYS } from '@/lib/constants/abilities';

const AbilitiesOrAll = z.union([
    z.literal('all'),
    z.array(z.enum(ABILITY_KEYS)).min(1),
]);

export const SAVE_FLAG_SCHEMAS = [
    z.object({
        ...flagBase,
        flag: z.literal('saveAdvantage'),
        abilities: AbilitiesOrAll,
        vsSpells: z.boolean().optional(),
        vsTags: z.array(z.enum(SAVE_SOURCE_TAGS)).min(1).optional(),
        vsConditions: z
            .array(z.string().regex(CONDITION_KEY_RE))
            .min(1)
            .max(6)
            .optional(),
        vsCreatureTypes: z
            .array(z.string().trim().min(1).max(60))
            .min(1)
            .max(20)
            .optional(),
    }),
] as const;
