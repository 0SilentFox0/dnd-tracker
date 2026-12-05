import { z } from 'zod';

import {
    LOCATION_FIELD_KEY_MAX,
    LOCATION_FIELD_VALUE_MAX,
    LOCATION_FIELDS_MAX,
    LOCATION_KIND_MAX,
    LOCATION_PAGE_MAX_BYTES,
    LOCATION_TAG_MAX,
    LOCATION_TAGS_MAX,
} from '@/lib/constants/world';
import { urlField } from '@/lib/schemas/common';
import { richDocSchema } from '@/lib/schemas/scenario';

const factsSchema = z.object({
    tags: z.array(z.string().trim().min(1).max(LOCATION_TAG_MAX)).max(LOCATION_TAGS_MAX),
    fields: z
        .array(
            z.object({
                key: z.string().trim().min(1).max(LOCATION_FIELD_KEY_MAX),
                value: z.string().max(LOCATION_FIELD_VALUE_MAX),
            })
        )
        .max(LOCATION_FIELDS_MAX),
    text: richDocSchema,
});

export const updateLocationPageSchema = z
    .object({
        expectedVersion: z.number().int().min(0),
        bannerUrl: urlField(2048).nullable().optional(),
        kind: z.string().trim().min(1).max(LOCATION_KIND_MAX).nullable().optional(),
        lore: richDocSchema.optional(),
        facts: factsSchema.optional(),
        inside: richDocSchema.optional(),
    })
    .refine(
        (b) =>
            JSON.stringify([b.lore, b.facts, b.inside]).length <=
            LOCATION_PAGE_MAX_BYTES,
        { message: 'world.validation.locationTooLarge' }
    );

export type UpdateLocationPageBody = z.infer<typeof updateLocationPageSchema>;
