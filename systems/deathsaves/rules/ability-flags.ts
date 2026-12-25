import { z } from 'zod';

import { flagBase } from '@/lib/utils/systems-kit/ability-schema';

export const DEATHSAVES_FLAG_SCHEMAS = [
    z.object({ ...flagBase, flag: z.literal('deathSaveAdvantage') }),
] as const;
