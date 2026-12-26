import { z } from 'zod';

import { MAX_CLOCK_STEP } from '@/lib/constants/campaign/game-clock';

export const gameClockStepSchema = z.object({
    minutes: z.number().int().min(1).max(MAX_CLOCK_STEP),
});

export type GameClockStepInput = z.infer<typeof gameClockStepSchema>;
