type Issue = {
    code: string;
    minimum?: unknown;
    origin?: string;
    format?: string;
    input?: unknown;
};

const MEASURED = new Set(['number', 'bigint', 'date']);

const MISSING = new Set(['invalid_type', 'invalid_union', 'invalid_value']);

function zodIssueKey(issue: Issue): string {
    const measured = MEASURED.has(issue.origin ?? '');

    if ('input' in issue && issue.input === undefined && MISSING.has(issue.code))
        return 'validation.required';

    switch (issue.code) {
        case 'too_small':
            if (measured) return 'validation.min';

            return issue.minimum === 1
                ? 'validation.required'
                : 'validation.minLength';
        case 'too_big':
            return measured ? 'validation.max' : 'validation.maxLength';
        case 'invalid_format':
            return issue.format === 'email'
                ? 'validation.email'
                : 'validation.invalid';
        default:
            return 'validation.invalid';
    }
}

export function zodErrorMap(issue: Issue): { message: string } {
    return { message: zodIssueKey(issue) };
}
