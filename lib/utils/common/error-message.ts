import { ApiError } from '@/lib/utils/api/api-error';

export function errorMessage(error: unknown, fallback: string): string {
    return error instanceof Error && error.message ? error.message : fallback;
}

/** A 409 says why the action is refused (a hero in battle), which a generic text would hide */
export function refusalOr(error: unknown, fallback: string): string {
    return error instanceof ApiError && error.status === 409
        ? errorMessage(error, fallback)
        : fallback;
}
