export const MARKETING_ZONE_HEADER = 'x-critnest-zone';

const EXACT = ['/', '/uk', '/sitemap.xml', '/robots.txt', '/indexnow.txt'];

const PREFIXES = ['/blog', '/uk/blog', '/site-static', '/site-assets'];

export function isMarketingPath(pathname: string): boolean {
    return (
        EXACT.includes(pathname) ||
        PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
    );
}

/** Supabase falls back to the Site URL for an unlisted redirectTo, so an auth link can land on the landing. */
export function isAuthFallback(pathname: string, params: URLSearchParams) {
    return (
        (pathname === '/' || pathname === '/uk') &&
        (params.has('code') || params.has('token_hash'))
    );
}

export function marketingRewriteTarget(
    pathname: string,
    search: string,
    origin: string
): URL | null {
    if (!isMarketingPath(pathname)) return null;

    return new URL(pathname + search, origin);
}
