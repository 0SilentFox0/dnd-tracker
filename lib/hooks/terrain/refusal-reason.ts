import { ApiError } from '@/lib/api/client';

interface Issue {
    code?: unknown;
    message?: unknown;
}

/** Why the server refused, to be put inside a sentence: the broken rules without field paths. Null for anything else. */
export function refusalReason(error: unknown): string | null {
    if (!(error instanceof ApiError)) return null;

    const body = (error.body ?? {}) as { error?: unknown; issues?: unknown };

    const issues: Issue[] = Array.isArray(body.issues) ? body.issues : [];

    const rules = issues.flatMap(({ code, message }) =>
        code === 'custom' && typeof message === 'string' ? [message.replace(/\.$/, '')] : []
    );

    if (rules.length) return [...new Set(rules)].join('; ');

    return typeof body.error === 'string' ? body.error : null;
}
