import { PASSWORD_MIN_LENGTH } from '@/lib/constants/platform/auth';
import { translateIssue } from '@/lib/i18n/translate/translate-issue';
import type { Translator } from '@/lib/i18n/translate/translator';
import { zodErrorMap } from '@/lib/i18n/translate/zod-errors';
import { readableMessage } from '@/lib/utils/api/network-error';

export { authPathWithNext, safeNextPath } from './next-path';

/** `t` is scoped to the `auth` namespace. A bare string comes from the address bar, so it is never shown as is. */
export function authErrorMessage(
    error: { code?: string; message?: string } | string | null | undefined,
    t: Translator
): string {
    const known = (code: string) => t.has(`errors.${code}`);

    const text = (code: string) =>
        code === 'weak_password'
            ? t(`errors.${code}`, { min: PASSWORD_MIN_LENGTH })
            : t(`errors.${code}`);

    if (!error) return text('fallback');

    if (typeof error === 'string')
        return text(known(error) ? error : 'fallback');

    if (error.code && known(error.code)) return text(error.code);

    if (error.message?.includes('provider is not enabled'))
        return text('provider_disabled');

    return error.message ? readableMessage(error.message) : text('fallback');
}

type FieldErrors = Record<string, string>;

interface FormIssue {
    path: PropertyKey[];
    message: string;
    minimum?: unknown;
    maximum?: unknown;
}

/** Reads a form through a Zod schema: values on success, the first translated message per field otherwise (`t` is the root translator). */
export function parseForm<T>(
    schema: {
        safeParse: (
            v: unknown,
            params?: { error: typeof zodErrorMap }
        ) =>
            | { success: true; data: T }
            | { success: false; error: { issues: FormIssue[] } };
    },
    form: HTMLFormElement,
    t: Translator
): { data: T; errors: null } | { data: null; errors: FieldErrors } {
    const result = schema.safeParse(Object.fromEntries(new FormData(form)), {
        error: zodErrorMap,
    });

    if (result.success) return { data: result.data, errors: null };

    const errors: FieldErrors = {};

    for (const issue of result.error.issues) {
        const key = String(issue.path[0] ?? 'form');

        errors[key] ??= translateIssue(t, issue);
    }

    return { data: null, errors };
}
