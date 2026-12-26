import type { NextResponse } from 'next/server';
import { gunzipSync } from 'node:zlib';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    MAX_BUNDLE_BYTES,
    MAX_IMPORT_WIRE_BYTES,
} from '@/lib/schemas/content/templates';
import { readLimitedBodyBytes } from '@/lib/utils/api/request/read-limited-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';

const ENVELOPE_BYTES = 4096;

/** A gzipped import becomes a plain JSON request; a plain one keeps the wire limit. */
export async function unpackImportRequest(
    request: Request
): Promise<{ request: Request; maxBytes: number } | NextResponse> {
    if (request.headers.get('content-type') !== 'application/gzip')
        return { request, maxBytes: MAX_IMPORT_WIRE_BYTES + ENVELOPE_BYTES };

    const packed = await readLimitedBodyBytes(request, MAX_IMPORT_WIRE_BYTES);

    if (!packed.ok) return errorResponse(API_ERRORS.BUNDLE_TOO_LARGE, 413);

    try {
        const json = gunzipSync(packed.bytes, {
            maxOutputLength: MAX_BUNDLE_BYTES,
        });

        return {
            request: new Request(request.url, {
                method: 'POST',
                body: new Uint8Array(json),
            }),
            maxBytes: MAX_BUNDLE_BYTES + ENVELOPE_BYTES,
        };
    } catch (error) {
        return (error as NodeJS.ErrnoException).code === 'ERR_BUFFER_TOO_LARGE'
            ? errorResponse(API_ERRORS.BUNDLE_TOO_LARGE, 413)
            : errorResponse(API_ERRORS.INVALID_JSON, 400);
    }
}
