import type { Prisma } from '@prisma/client';
import type { ZodType } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/utils/api/content-error';
import {
    isLargeInput,
    safeParseInput,
} from '@/lib/utils/api/request/safe-parse-input';
import { upgradeLegacyScales } from '@/lib/utils/rules/scales/ready/upgrade-names';

export { ContentError };

export function parseInput<T>(
    schema: ZodType<T>,
    raw: unknown,
    message: string = API_ERRORS.INVALID_BODY
): T {
    const parsed = safeParseInput(schema, raw);

    if (!parsed.success)
        throw new ContentError(message, 400, parsed.error.issues);

    return parsed.data;
}

/** A content body may still carry the names of a replaced module; `safeParseInput` translates all but a large one */
export const parseContent = <T>(schema: ZodType<T>, raw: unknown) =>
    parseInput(schema, isLargeInput(raw) ? upgradeLegacyScales(raw) : raw);

export const toJsonInput = (v: unknown) =>
    v === undefined ? undefined : (v as Prisma.InputJsonValue);
