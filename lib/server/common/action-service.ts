import { ContentError } from '@/lib/server/content/errors';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';
import { ownHandler } from '@/lib/utils/common/own-handler';

export function assertFingerprint(
    state: unknown,
    expected: string | undefined,
    error: string,
    status = 409
) {
    if (expected && requestDigest(state) !== expected)
        throw new ContentError(error, status);
}

export function operationHandler<H>(
    handlers: Record<string, H>,
    operation: string,
    unknownError: string
): H {
    const handler = ownHandler(handlers, operation);

    if (!handler) throw new ContentError(unknownError, 400);

    return handler;
}
