import { LEGAL_PATHS } from '@/lib/constants/platform/site';
import { LOCALE_COOKIE } from '@/lib/i18n/config';

export const MARKETING_ZONE_HEADER = 'x-critnest-zone';

const EXACT = [
    '/',
    '/uk',
    '/sitemap.xml',
    '/robots.txt',
    '/indexnow.txt',
    ...LEGAL_PATHS,
];

const PREFIXES = ['/blog', '/uk/blog', '/features', '/uk/features'];

export function isMarketingPath(pathname: string): boolean {
    return (
        EXACT.includes(pathname) ||
        PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
    );
}

/** `/en` is the default-locale duplicate of `/`: the marketing site never serves it, so redirect before auth does. */
export function defaultLocaleRedirect(pathname: string): string | null {
    if (pathname === '/en') return '/';

    if (/^\/en\/(blog|features)(\/|$)/.test(pathname)) return pathname.slice(3);

    return null;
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

export function marketingRequestHeaders(
    incoming: Headers,
    secret: string
): Headers {
    const headers = new Headers(incoming);

    const locale = incoming
        .get('cookie')
        ?.split(';')
        .map((c) => c.trim())
        .find((c) => c.startsWith(`${LOCALE_COOKIE}=`));

    headers.delete('cookie');
    headers.delete('authorization');
    headers.delete('x-forwarded-host');

    if (locale) headers.set('cookie', locale);

    headers.set(MARKETING_ZONE_HEADER, secret);

    return headers;
}
