import { z } from 'zod';

import { SPELL_RANK_CAP } from '@/lib/constants/spells/spells';
import { DurationSchema } from '@/lib/utils/abilities/schema/common';

export const GrantSpellSchema = z.object({
    kind: z.literal('grantSpell'),
    maxLevel: z.number().int().min(0).max(SPELL_RANK_CAP),
    onOption: z.number().int().min(0).max(6).optional(),
    duration: DurationSchema,
});
