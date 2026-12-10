import { z } from 'zod';

const docShape = z.object({ type: z.literal('doc'), content: z.array(z.unknown()) }).passthrough();

/** Structural guard for imported bundles (renderers read `lore.content`, `facts.tags`, …); storage rules stay on the PUT path. */
export const bundleProfileLoreSchema = docShape;

export const bundleProfileFactsSchema = z.object({
    tags: z.array(z.string()),
    fields: z.array(z.object({ key: z.string(), value: z.string() })),
    text: docShape,
});
