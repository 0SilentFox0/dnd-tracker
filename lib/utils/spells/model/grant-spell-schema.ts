import { z } from 'zod';

import { DurationSchema } from '@/lib/utils/abilities/schema/common';

export const GrantSpellSchema = z.object({
    kind: z.literal('grantSpell'),
    maxLevel: z.number().int().min(0).max(9),
    onOption: z.number().int().min(0).max(6).optional(),
    duration: DurationSchema,
});
