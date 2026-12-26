import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import { readLimitedBody } from '@/lib/utils/api/request/read-limited-body';

export type JsonBody =
    | { ok: true; value: unknown }
    | { ok: false; reason: 'size' | 'json' };

export async function readJsonBody(
    req: Request,
    maxBytes: number = BODY_LIMITS.default
): Promise<JsonBody> {
    try {
        const body = await readLimitedBody(req, maxBytes);

        return body.ok
            ? { ok: true, value: JSON.parse(body.text) }
            : { ok: false, reason: 'size' };
    } catch {
        return { ok: false, reason: 'json' };
    }
}
