import type { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';

import 'server-only';
import {
    hasAnalyticsConsent,
    PENDING_SIGN_UP_COOKIE,
    PENDING_SIGN_UP_MAX_AGE,
} from '@/lib/analytics/consent';

const NEW_USER_MS = 2 * 60 * 1000;

/** Email sign-ups are reported by the form, so only a first Google sign-in is marked here. */
export function markGoogleSignUp(
    user: User,
    request: Request,
    res: NextResponse
): void {
    if (!process.env.NEXT_PUBLIC_GTM_ID) return;

    if (!hasAnalyticsConsent(request.headers.get('cookie') ?? '')) return;

    if (user.app_metadata?.provider !== 'google') return;

    if (!(Date.now() - Date.parse(user.created_at) < NEW_USER_MS)) return;

    res.cookies.set(PENDING_SIGN_UP_COOKIE, 'google', {
        path: '/',
        maxAge: PENDING_SIGN_UP_MAX_AGE,
        sameSite: 'lax',
    });
}
