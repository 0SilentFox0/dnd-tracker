import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';

const docShape = z
    .object({
        type: z.literal('doc'),
        content: z.array(z.unknown()).max(LIST_LIMITS.docNodes),
    })
    .passthrough();

/** Structural guard for imported bundles (renderers read `lore.content`, `facts.tags`, …); storage rules stay on the PUT path. */
export const bundleProfileLoreSchema = docShape;

export const bundleProfileFactsSchema = z.object({
    tags: z.array(z.string()).max(LIST_LIMITS.parts),
    fields: z
        .array(z.object({ key: z.string(), value: z.string() }))
        .max(LIST_LIMITS.parts),
    text: docShape,
});
