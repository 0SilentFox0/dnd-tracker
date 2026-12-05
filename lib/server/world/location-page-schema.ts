import { z } from 'zod';

import { MARK_TYPES, NODE_TYPES } from '@/lib/constants/scenario';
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
import { isHostedOnProjectStorage } from '@/lib/utils/common/image-url';
import type { RichNode } from '@/types/scenario';

const attrsSchema = z.record(z.string(), z.unknown());

const short = (v: unknown) =>
    v == null || (typeof v === 'string' && v.length <= 300);

// unlike scenario images, location images have no media id: the src itself is the reference
const locationImageOk = (attrs: Record<string, unknown> | undefined) => {
    const { src, alt, caption } = attrs ?? {};

    return (
        typeof src === 'string' &&
        isHostedOnProjectStorage(src) &&
        short(alt) &&
        short(caption)
    );
};

const locationNodeSchema: z.ZodType<RichNode> = z.lazy(() =>
    z
        .object({
            type: z.enum(NODE_TYPES),
            attrs: attrsSchema.optional(),
            content: z.array(locationNodeSchema).optional(),
            marks: z
                .array(
                    z.object({
                        type: z.enum(MARK_TYPES),
                        attrs: attrsSchema.optional(),
                    })
                )
                .optional(),
            text: z.string().optional(),
        })
        .refine((n) => n.type !== 'image' || locationImageOk(n.attrs), {
            message: 'world.validation.locationImage',
        })
);

const richDocSchema = z.object({
    type: z.literal('doc'),
    content: z.array(locationNodeSchema),
});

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

export const updateLocationPageSchema = z
    .object({
        expectedVersion: z.number().int().min(0),
        bannerUrl: urlField(2048).nullable().optional(),
        kind: z
            .string()
            .trim()
            .min(1)
            .max(LOCATION_KIND_MAX)
            .nullable()
            .optional(),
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
