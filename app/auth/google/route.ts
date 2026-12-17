import { NextResponse } from 'next/server';

import { getRedirectOrigin } from '../callback/redirect-origin';

import {
    buildGoogleAuthUrl,
    encodeFlow,
    FLOW_COOKIE_MAX_AGE,
    flowCookieOptions,
    GOOGLE_FLOW_COOKIE,
    googleConfig,
    newGoogleFlow,
} from '@/lib/server/auth/google-oauth';
import { safeNextPath } from '@/lib/utils/auth';

export async function GET(request: Request) {
    const origin = getRedirectOrigin(request);

    const config = googleConfig();

    if (!config) {
        console.error('Google OAuth is not configured');

        return NextResponse.redirect(
            `${origin}/sign-in?error=provider_disabled`
        );
    }

    const next = safeNextPath(new URL(request.url).searchParams.get('next'));

    const flow = newGoogleFlow(next);

    const res = NextResponse.redirect(
        buildGoogleAuthUrl(config.clientId, origin, flow)
    );

    res.cookies.set(
        GOOGLE_FLOW_COOKIE,
        encodeFlow(flow),
        flowCookieOptions(request, FLOW_COOKIE_MAX_AGE)
    );

    return res;
}
