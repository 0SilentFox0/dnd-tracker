import { APICallError, RetryError } from 'ai';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';

const statusOf = (error: unknown) => {
    const base = RetryError.isInstance(error) ? error.lastError : error;

    return APICallError.isInstance(base) ? base.statusCode : undefined;
};

// never echo provider error text: it may quote the request, including the key
export function aiErrorMessage(error: unknown): string {
    const status = statusOf(error);

    if (status === 401) return API_ERRORS.AI_KEY_INVALID;

    if (status === 403 || status === 404) return API_ERRORS.AI_MODEL_FORBIDDEN;

    if (status === 429) return API_ERRORS.AI_RATE_LIMIT;

    if (status === 503 || status === 529)
        return API_ERRORS.AI_PROVIDER_OVERLOADED;

    return API_ERRORS.AI_PROVIDER_DOWN;
}
