import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { isImageLink } from '@/lib/utils/common/image-url';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';

export const SystemDataSchema = boundedRecord(
    z.unknown(),
    LIST_LIMITS.keys,
    200
);

export const hexColorSchema = (message = 'validation.hexColor') =>
    z.string().regex(/^#[0-9a-f]{6}$/i, message);

/** A link that opens nothing but a page or a picture */
export const urlField = (max?: number, message?: string) => {
    const url = z
        .string()
        .url(message)
        .regex(/^(https?:|data:image\/)/i, message);

    return max === undefined ? url : url.max(max);
};

/** A stored image: an http(s) link or a site path; an empty value clears it. */
export const imageLinkField = (message = 'common.iconUrl.invalid') =>
    z.preprocess(
        (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
        z
            .string()
            .trim()
            .max(2000)
            .refine(isImageLink, message)
            .nullable()
            .optional()
    );
