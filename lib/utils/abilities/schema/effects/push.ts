import { z } from 'zod';

import { AbilityTargetSchema } from '@/lib/utils/abilities/schema/common';

export const PushSchema = z.object({
    kind: z.literal('push'),
    feet: z.number().int().min(5).max(60).multipleOf(5),
    from: z.literal('caster'),
    mode: z.enum(['away', 'toward', 'toCell']).optional(),
    teleport: z.literal(true).optional(),
    landNear: z.literal(true).optional(),
    target: AbilityTargetSchema.optional(),
});
