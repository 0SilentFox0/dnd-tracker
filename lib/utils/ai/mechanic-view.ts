import { z } from 'zod';

import type { MechanicDraftView } from '@/types/assistant';

const schema = z.object({
    sections: z.array(
        z.object({
            title: z.string(),
            lines: z.array(z.string()),
            note: z.string().optional(),
        })
    ),
    odds: z.array(z.string()),
});

/** `after` of a `$mechanic` change, or null when it is not the sentences the card draws */
export const mechanicViewOf = (after: unknown): MechanicDraftView | null =>
    schema.safeParse(after).data ?? null;
