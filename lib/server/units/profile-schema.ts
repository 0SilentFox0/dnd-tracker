import { z } from 'zod';

import {
    UNIT_PROFILE_GALLERY_MAX,
    UNIT_PROFILE_MAX_BYTES,
} from '@/lib/constants/unit-profile';
import {
    LOCATION_FIELD_KEY_MAX,
    LOCATION_FIELD_VALUE_MAX,
    LOCATION_FIELDS_MAX,
    LOCATION_TAG_MAX,
    LOCATION_TAGS_MAX,
} from '@/lib/constants/world';
import { urlField } from '@/lib/schemas/common';
import { richDocSchemaWith, shortImageText } from '@/lib/schemas/scenario';
import { isHostedOnProjectStorage } from '@/lib/utils/common/image-url';

const imageOk = (attrs: Record<string, unknown> | undefined) => {
    const { src, alt, caption } = attrs ?? {};

    return (
        typeof src === 'string' &&
        isHostedOnProjectStorage(src) &&
        shortImageText(alt) &&
        shortImageText(caption)
    );
};

const richDoc = richDocSchemaWith(imageOk, 'units.validation.profileImage');

export const updateUnitProfileSchema = z
    .object({
        expectedVersion: z.number().int().min(0),
        lore: richDoc.optional(),
        facts: z
            .object({
                tags: z
                    .array(z.string().trim().min(1).max(LOCATION_TAG_MAX))
                    .max(LOCATION_TAGS_MAX),
                fields: z
                    .array(
                        z.object({
                            key: z
                                .string()
                                .trim()
                                .min(1)
                                .max(LOCATION_FIELD_KEY_MAX),
                            value: z.string().max(LOCATION_FIELD_VALUE_MAX),
                        })
                    )
                    .max(LOCATION_FIELDS_MAX),
                text: richDoc,
            })
            .optional(),
        gallery: z
            .array(urlField(2048))
            .max(UNIT_PROFILE_GALLERY_MAX)
            .optional(),
    })
    .refine(
        (b) => JSON.stringify([b.lore, b.facts]).length <= UNIT_PROFILE_MAX_BYTES,
        { message: 'units.validation.profileTooLarge' }
    );
