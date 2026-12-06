import { z } from 'zod';

import {
    LOCATION_FIELD_KEY_MAX,
    LOCATION_FIELD_VALUE_MAX,
    LOCATION_FIELDS_MAX,
    LOCATION_GALLERY_MAX,
    LOCATION_LINKS_MAX,
    LOCATION_PAGE_MAX_BYTES,
    LOCATION_ROLL_ROW_MAX,
    LOCATION_ROLL_ROWS_MAX,
    LOCATION_ROLL_TABLES_MAX,
    LOCATION_ROLL_TITLE_MAX,
    LOCATION_TAG_MAX,
    LOCATION_TAGS_MAX,
} from '@/lib/constants/world';
import { LOCATION_TEMPLATE_KEYS } from '@/lib/constants/world-location-templates';
import { urlField } from '@/lib/schemas/common';
import { richDocSchemaWith, shortImageText } from '@/lib/schemas/scenario';
import { isHostedOnProjectStorage } from '@/lib/utils/common/image-url';

// unlike scenario images, location images have no media id: the src itself is the reference
const locationImageOk = (attrs: Record<string, unknown> | undefined) => {
    const { src, alt, caption } = attrs ?? {};

    return (
        typeof src === 'string' &&
        isHostedOnProjectStorage(src) &&
        shortImageText(alt) &&
        shortImageText(caption)
    );
};

const richDocSchema = richDocSchemaWith(
    locationImageOk,
    'world.validation.locationImage'
);

const factsSchema = z.object({
    tags: z
        .array(z.string().trim().min(1).max(LOCATION_TAG_MAX))
        .max(LOCATION_TAGS_MAX),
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

const uniqueIds = z
    .array(z.string().min(1).max(40))
    .max(LOCATION_LINKS_MAX)
    .refine((ids) => new Set(ids).size === ids.length);

const rollTablesSchema = z
    .array(
        z.object({
            id: z.string().min(1).max(40),
            title: z.string().trim().max(LOCATION_ROLL_TITLE_MAX),
            rows: z
                .array(z.string().max(LOCATION_ROLL_ROW_MAX))
                .max(LOCATION_ROLL_ROWS_MAX),
        })
    )
    .max(LOCATION_ROLL_TABLES_MAX)
    .refine((tables) => new Set(tables.map((x) => x.id)).size === tables.length);

export const updateLocationPageSchema = z
    .object({
        expectedVersion: z.number().int().min(0),
        bannerUrl: urlField(2048).nullable().optional(),
        gallery: z
            .array(urlField(2048))
            .max(LOCATION_GALLERY_MAX)
            .optional(),
        kind: z.enum(LOCATION_TEMPLATE_KEYS).nullable().optional(),
        lore: richDocSchema.optional(),
        facts: factsSchema.optional(),
        inside: richDocSchema.optional(),
        battleIds: uniqueIds.optional(),
        trackIds: uniqueIds.optional(),
        rollTables: rollTablesSchema.optional(),
    })
    .refine(
        (b) =>
            JSON.stringify([b.lore, b.facts, b.inside]).length <=
            LOCATION_PAGE_MAX_BYTES,
        { message: 'world.validation.locationTooLarge' }
    );

export type UpdateLocationPageBody = z.infer<typeof updateLocationPageSchema>;
