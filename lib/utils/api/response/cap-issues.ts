import { isRecord } from '@/lib/utils/common/records/is-record';

const MAX_ISSUES = 50;

/** Errors of union branches, for the whole answer: they must not push the errors of other fields out */
const MAX_BRANCH_ISSUES = 100;

const MAX_KEYS = 20;

const MAX_TEXT = 100;

const MAX_MESSAGE = 500;

const cut = (value: unknown, max: number): unknown =>
    typeof value === 'string' && value.length > max
        ? `${value.slice(0, max)}…`
        : value;

const shorten = (value: unknown) => cut(value, MAX_TEXT);

/** The first errors of a refused body. Paths, unknown keys and the message that names them come from the body, so they are cut too. */
export function capIssues(issues: unknown): unknown {
    if (!Array.isArray(issues)) return issues;

    let left = MAX_BRANCH_ISSUES;

    const capBranch = (branch: unknown): unknown => {
        if (!Array.isArray(branch)) return branch;

        const kept = branch.slice(0, left);

        left -= kept.length;

        return kept.map(capOne);
    };

    const capOne = (issue: unknown): unknown => {
        if (!isRecord(issue)) return issue;

        const { path, keys, errors, issues: nested } = issue;

        return {
            ...issue,
            ...('message' in issue && {
                message: cut(issue.message, MAX_MESSAGE),
            }),
            ...(Array.isArray(path) && {
                path: path.slice(0, MAX_KEYS).map(shorten),
            }),
            ...(Array.isArray(keys) && {
                keys: keys.slice(0, MAX_KEYS).map(shorten),
            }),
            ...(Array.isArray(errors) && { errors: errors.map(capBranch) }),
            ...(Array.isArray(nested) && { issues: capBranch(nested) }),
        };
    };

    return issues.slice(0, MAX_ISSUES).map(capOne);
}
