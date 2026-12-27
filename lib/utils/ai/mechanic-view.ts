import { z } from 'zod';

import type { MechanicDraftView } from '@/types/assistant';

const texts = z.array(z.string()).max(200);

const schema = z.object({
    sections: z
        .array(
            z.object({
                title: z.string(),
                lines: texts,
                note: z.string().optional(),
            })
        )
        .max(20),
    odds: texts,
});

/** `after` of a `$mechanic` change, or null when it is not the sentences the card draws */
export const mechanicViewOf = (after: unknown): MechanicDraftView | null =>
    schema.safeParse(after).data ?? null;
