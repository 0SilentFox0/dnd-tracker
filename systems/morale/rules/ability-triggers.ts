import { z } from 'zod';

export const MORALE_TRIGGER_SCHEMAS = [
    z.object({
        event: z.literal('moraleCheck'),
        result: z.enum(['success', 'fail', 'any']),
        whose: z.enum(['self', 'ally']),
    }),
] as const;
