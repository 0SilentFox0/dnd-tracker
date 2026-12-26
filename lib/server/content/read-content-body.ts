import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/server/content/errors';
import { readJsonBody } from '@/lib/utils/api/request/read-json-body';

export async function readContentBody(
    req: Request,
    maxBytes?: number,
    invalid: string = API_ERRORS.INVALID_JSON
): Promise<unknown> {
    const body = await readJsonBody(req, maxBytes);

    if (body.ok) return body.value;

    throw body.reason === 'size'
        ? new ContentError(API_ERRORS.BODY_TOO_LARGE, 413)
        : new ContentError(invalid, 400);
}
