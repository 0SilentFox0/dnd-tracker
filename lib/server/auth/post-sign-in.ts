import type { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';

import 'server-only';
import type { Locale } from '@/lib/i18n/config';
import { readLocaleCookie, setLocaleCookie } from '@/lib/i18n/locale/cookie';
import { ensureDbUser } from '@/lib/server/users/db-user';
import { syncUserLocale } from '@/lib/server/users/locale';

/** Creates/refreshes the DB user and restores the profile locale onto the redirect response. */
export async function finishSignIn(
    user: User,
    request: Request,
    res: NextResponse
): Promise<void> {
    let locale: Locale | null = null;

    try {
        await ensureDbUser(user, { refresh: true });

        locale = await syncUserLocale(user.id, readLocaleCookie(request));
    } catch (dbError) {
        // the session is valid either way; the row is created again on the first campaign create/join
        console.error('Database error:', dbError);
    }

    if (locale) setLocaleCookie(res, locale, request);
}
