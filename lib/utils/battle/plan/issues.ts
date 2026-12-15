/** Server `plan-update` 400 body issues → dotted paths such as `triggers.0.actions.1.participantIds.0`. */
export function planIssuePaths(body: unknown): string[] {
    const issues = (body as { issues?: unknown } | null)?.issues;

    if (!Array.isArray(issues)) return [];

    return issues.flatMap((issue) => {
        const path = (issue as { path?: unknown } | null)?.path;

        return Array.isArray(path) ? [path.join('.')] : [];
    });
}

export const isRefIssuePath = (path: string) =>
    /(^|\.)participantIds?(\.\d+)?$/.test(path);
