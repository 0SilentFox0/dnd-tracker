import { z } from 'zod';

import type { WorldViewEvent, WorldViewPatch } from '@/types/campaign/world';

export const worldViewEventSchema: z.ZodType<WorldViewEvent> = z.object({
    campaignId: z.string(),
    seq: z.number(),
    view: z
        .object({
            mapId: z.string().nullable(),
            patch: z.custom<WorldViewPatch>().optional(),
        })
        .optional(),
    journal: z.literal(true).optional(),
});
