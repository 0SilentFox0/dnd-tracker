import { type NextRequest, NextResponse } from 'next/server';

import {
    defaultLocaleRedirect,
    isAuthFallback,
    marketingRequestHeaders,
    marketingRewriteTarget,
} from '@/lib/marketing/zone';
import {
    newNonce,
    nonceCsp,
    nonceCspHeaderName,
    usesNonce,
} from '@/lib/security/csp';
import { updateSession } from '@/lib/supabase/middleware';

function rewriteToMarketing(request: NextRequest): NextResponse | null {
    const origin = process.env.MARKETING_ORIGIN;

    const secret = process.env.MARKETING_ZONE_SECRET;

    if (!origin || !secret) return null;

    const { pathname, search } = request.nextUrl;

    const target = marketingRewriteTarget(pathname, search, origin);

    if (!target) return null;

    const headers = marketingRequestHeaders(request.headers, secret);

    return NextResponse.rewrite(target, { request: { headers } });
}

export async function proxy(request: NextRequest) {
    const { pathname, searchParams } = request.nextUrl;

    if (isAuthFallback(pathname, searchParams)) {
        const url = request.nextUrl.clone();

        url.pathname = '/auth/callback';

        return NextResponse.redirect(url);
    }

    const enTarget = defaultLocaleRedirect(pathname);

    if (enTarget) {
        const url = request.nextUrl.clone();

        url.pathname = enTarget;

        return NextResponse.redirect(url, 308);
    }

    const rewritten = rewriteToMarketing(request);

    if (rewritten) return rewritten;

    // Crawlers send no Accept-Language; the marketing site indexes /sign-up as an English page
    if (
        pathname.startsWith('/sign-up') &&
        !request.headers.get('accept-language')
    )
        request.headers.set('accept-language', 'en');

    const nonce = usesNonce(request.nextUrl.pathname) ? newNonce() : null;

    if (nonce) {
        // Next reads the nonce from the forwarded request CSP header and stamps it on its scripts
        request.headers.set(nonceCspHeaderName(), nonceCsp(nonce));
    }

    const response = await updateSession(request);

    if (nonce && !response.headers.has('location')) {
        response.headers.set(nonceCspHeaderName(), nonceCsp(nonce));
    }

    return response;
}

export const config = {
    matcher: [
        // Skip Next.js internals, marketing assets (next.config rewrites) and static files, unless found in search params
        '/((?!_next|site-static/|site-assets/|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|txt|xml|docx?|xlsx?|zip|webmanifest)).*)',
        // API routes: CSRF check only, no auth round trip (see updateSession)
        '/(api|trpc)(.*)',
        // the first entry skips these extensions, but they are served by the marketing site
        '/en',
        '/en/blog/:path*',
        '/en/features/:path*',
        '/sitemap.xml',
        '/robots.txt',
        '/indexnow.txt',
        '/blog/:path*',
        '/uk/blog/:path*',
        '/features/:path*',
        '/uk/features/:path*',
        // NONCE_PATH_PREFIXES again (the matcher must be literal): `/join/a.png` is a page too
        '/admin/:path*',
        '/campaigns/:path*',
        '/feedback/:path*',
        '/forgot-password/:path*',
        '/help/:path*',
        '/join/:path*',
        '/library/:path*',
        '/profile/:path*',
        '/reset-password/:path*',
        '/settings/:path*',
        '/sign-in/:path*',
        '/sign-up/:path*',
    ],
};
