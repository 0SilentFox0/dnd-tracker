import { z } from 'zod';

import { createSessionSchema } from '@/lib/schemas/campaign/world';

export const startGameSessionSchema = createSessionSchema.partial({
    name: true,
});

export const endGameSessionSchema = z.object({
    reason: z.enum(['dm', 'idle']).default('dm'),
});
