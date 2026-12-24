/** First segments of the app pages a guest must sign in for; the test compares them with `app/(app)`. */
export const PROTECTED_SEGMENTS = [
    'admin',
    'campaigns',
    'demo',
    'dev',
    'feedback',
    'help',
    'join',
    'library',
    'ops',
    'profile',
    'settings',
] as const;

const PROTECTED: ReadonlySet<string> = new Set([
    '',
    'auth',
    ...PROTECTED_SEGMENTS,
]);

export function isProtectedPath(pathname: string): boolean {
    const segment = pathname.split('/')[1] ?? '';

    try {
        // the router decodes the path, so `/%63ampaigns` is `/campaigns`
        return PROTECTED.has(decodeURIComponent(segment).toLowerCase());
    } catch {
        return true;
    }
}
