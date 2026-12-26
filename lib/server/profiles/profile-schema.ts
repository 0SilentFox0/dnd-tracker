import { z } from 'zod';

import {
    LOCATION_FIELD_KEY_MAX,
    LOCATION_FIELD_VALUE_MAX,
    LOCATION_FIELDS_MAX,
    LOCATION_TAG_MAX,
    LOCATION_TAGS_MAX,
} from '@/lib/constants/campaign/world';
import {
    richDocSchemaWith,
    shortImageText,
} from '@/lib/schemas/campaign/scenario';
import { urlField } from '@/lib/schemas/common';
import { isHostedOnProjectStorage } from '@/lib/utils/common/image-url';

/** Unlike scenario images, a profile image has no media id: the src itself is the reference */
export const hostedImageOk = (attrs: Record<string, unknown> | undefined) => {
    const { src, alt, caption } = attrs ?? {};

    return (
        typeof src === 'string' &&
        isHostedOnProjectStorage(src) &&
        shortImageText(alt) &&
        shortImageText(caption)
    );
};

/** Schemas of an entity profile (lore + facts + gallery); the entities differ only in limits and message keys. */
export function profileSchemas(opts: {
    galleryMax: number;
    maxBytes: number;
    imageMessage: string;
    tooLargeMessage: string;
}) {
    const doc = richDocSchemaWith(hostedImageOk, opts.imageMessage);

    const facts = z.object({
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
        text: doc,
    });

    const update = z
        .object({
            expectedVersion: z.number().int().min(0),
            lore: doc.optional(),
            facts: facts.optional(),
            gallery: z.array(urlField(2048)).max(opts.galleryMax).optional(),
        })
        .refine(
            (b) => JSON.stringify([b.lore, b.facts]).length <= opts.maxBytes,
            { message: opts.tooLargeMessage }
        );

    return { doc, facts, update };
}
