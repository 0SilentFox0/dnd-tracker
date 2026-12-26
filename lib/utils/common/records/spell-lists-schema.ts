import { z } from 'zod';

import { SPELL_LIST_LIMITS } from '@/lib/constants/spells/spells';

/** Names of the lists a spell is filed under */
export const SpellListsSchema = z
    .array(z.string().trim().min(1).max(SPELL_LIST_LIMITS.length))
    .max(SPELL_LIST_LIMITS.count);
