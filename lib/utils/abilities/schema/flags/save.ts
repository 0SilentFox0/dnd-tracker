import { z } from 'zod';

import { flagBase, linkableFlagBase } from './base';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { SAVE_SOURCE_TAGS } from '@/lib/utils/abilities/schema/kinds';

const AbilitiesOrAll = z.union([
    z.literal('all'),
    z.array(z.enum(ABILITY_KEYS)).max(LIST_LIMITS.parts).min(1),
]);

export const SAVE_FLAG_SCHEMAS = [
    z.object({
        ...linkableFlagBase,
        flag: z.literal('saveAdvantage'),
        abilities: AbilitiesOrAll,
        vsSpells: z.boolean().optional(),
        vsTags: z
            .array(z.enum(SAVE_SOURCE_TAGS))
            .max(LIST_LIMITS.parts)
            .min(1)
            .optional(),
        vsConditions: z.array(z.string().max(40)).min(1).max(6).optional(),
        vsCreatureTypes: z
            .array(z.string().trim().min(1).max(60))
            .min(1)
            .max(20)
            .optional(),
    }),
    z.object({ ...flagBase, flag: z.literal('maxHpLock') }),
] as const;
