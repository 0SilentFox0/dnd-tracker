import { z } from 'zod';

export const zoneIllusionShape = {
    illusion: z.object({ study: z.literal('investigation') }).optional(),
    seenThroughBy: z.array(z.string().min(1).max(100)).max(40).optional(),
    revealOnTrigger: z.literal(true).optional(),
};
