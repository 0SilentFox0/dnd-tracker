import { z } from 'zod';

import { AbilityTargetSchema } from '@/lib/utils/abilities/schema/common';

const StabilizeSchema = z.object({
    kind: z.literal('stabilize'),
    target: AbilityTargetSchema.optional(),
});

export const DEATHSAVES_MODULE_EFFECT_SCHEMAS = [StabilizeSchema] as const;
