import type { NextResponse } from 'next/server';
import type { ZodType } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { readJsonBody } from '@/lib/utils/api/request/read-json-body';
import { safeParseInput } from '@/lib/utils/api/request/safe-parse-input';
import { errorResponse } from '@/lib/utils/api/response/api-response';

/** `maxBytes` defaults to `BODY_LIMITS.default`; anything larger is 413. */
export async function parseBody<T>(
    schema: ZodType<T>,
    req: Request,
    message: string = API_ERRORS.INVALID_BODY,
    options: { maxBytes?: number } = {}
): Promise<T | NextResponse> {
    const body = await readJsonBody(req, options.maxBytes);

    if (!body.ok)
        return body.reason === 'size'
            ? errorResponse(API_ERRORS.BODY_TOO_LARGE, 413)
            : errorResponse(API_ERRORS.INVALID_JSON, 400);

    const parsed = safeParseInput(schema, body.value);

    return parsed.success
        ? parsed.data
        : errorResponse(message, 400, parsed.error.issues);
}
