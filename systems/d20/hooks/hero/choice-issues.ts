import { ApiError } from '@/lib/api/systems-kit';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { ChoiceIssue } from '@/systems/d20/types/choices';

// the 400 body may carry plain Zod issues (path is an array), not only ChoiceIssue
const isChoiceIssue = (i: unknown): i is ChoiceIssue =>
    isRecord(i) && typeof i.path === 'string' && typeof i.message === 'string';

/** Choice issues of a refused request; empty for any other failure */
export const choiceIssuesOf = (error: unknown): ChoiceIssue[] => {
    const body: unknown = error instanceof ApiError ? error.body : undefined;

    return isRecord(body) && Array.isArray(body.issues)
        ? body.issues.filter(isChoiceIssue)
        : [];
};
