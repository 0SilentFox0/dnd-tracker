import { NextResponse } from 'next/server';

import { getRedirectOrigin } from '../../callback/redirect-origin';

import {
    decodeFlow,
    exchangeGoogleCode,
    flowCookieOptions,
    GOOGLE_FLOW_COOKIE,
    googleConfig,
    stateMatches,
} from '@/lib/server/auth/google-oauth';
import { finishSignIn } from '@/lib/server/auth/post-sign-in';
import { createClient } from '@/lib/supabase/server';
import { safeNextPath } from '@/lib/utils/auth';

export async function GET(request: Request) {
    const url = new URL(request.url);

    const origin = getRedirectOrigin(request);

    const flow = decodeFlow(
        request.headers
            .get('cookie')
            ?.split(/;\s*/)
            .find((part) => part.startsWith(`${GOOGLE_FLOW_COOKIE}=`))
            ?.slice(GOOGLE_FLOW_COOKIE.length + 1)
    );

    const finish = (res: NextResponse) => {
        res.cookies.set(GOOGLE_FLOW_COOKIE, '', flowCookieOptions(request, 0));

        return res;
    };

    const fail = (reason: string) =>
        finish(
            NextResponse.redirect(
                `${origin}/sign-in?error=${encodeURIComponent(reason)}`
            )
        );

    const providerError = url.searchParams.get('error');

    if (providerError) {
        console.error('Google OAuth error:', providerError);

        return fail(
            providerError === 'access_denied'
                ? 'access_denied'
                : 'exchange_failed'
        );
    }

    if (!stateMatches(flow, url.searchParams.get('state')) || !flow)
        return fail('exchange_failed');

    const code = url.searchParams.get('code');

    if (!code) return fail('no_code');

    const config = googleConfig();

    if (!config) return fail('provider_disabled');

    try {
        const idToken = await exchangeGoogleCode(config, origin, code);

        if (!idToken) return fail('exchange_failed');

        const supabase = await createClient();

        const { data, error } = await supabase.auth.signInWithIdToken({
            provider: 'google',
            token: idToken,
            nonce: flow.nonce,
        });

        if (error || !data.user) {
            console.error('Google sign-in failed:', error);

            return fail(error?.code ?? 'exchange_failed');
        }

        const res = finish(
            NextResponse.redirect(`${origin}${safeNextPath(flow.next)}`)
        );

        await finishSignIn(data.user, request, res);

        return res;
    } catch (error) {
        console.error('Unexpected error in Google callback:', error);

        return fail('unexpected');
    }
}
