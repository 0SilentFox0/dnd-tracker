'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import { useAccountSeed } from './useSessionUser';

import { rememberSignUp, trackEvent } from '@/lib/analytics/events';
import { localeApi } from '@/lib/api/locale';
import {
    AFTER_SIGN_IN_PATH,
    RESET_PASSWORD_PATH,
} from '@/lib/constants/platform/auth';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type {
    NewPasswordValues,
    SignInValues,
    SignUpValues,
} from '@/lib/schemas/account/auth';
import { createClient } from '@/lib/supabase/client';
import { authErrorMessage, safeNextPath } from '@/lib/utils/auth';

function useAuthClient() {
    return useMemo(() => createClient(), []);
}

/** A full load: a client navigation would keep the auth page's security policy and its server state. */
function leaveAuthPage(next: string): void {
    window.location.replace(next);
}

function callbackUrl(next: string): string {
    const url = new URL('/auth/callback', window.location.origin);

    if (next !== AFTER_SIGN_IN_PATH) url.searchParams.set('next', next);

    return url.toString();
}

function useRequestState() {
    const t = useTranslator('auth');

    const [pending, setPending] = useState(false);

    const [error, setError] = useState<string | null>(null);

    const run = async (
        request: () => Promise<{ code?: string; message?: string } | null>
    ): Promise<boolean> => {
        setPending(true);
        setError(null);

        try {
            const failure = await request();

            if (failure) setError(authErrorMessage(failure, t));

            return !failure;
        } catch (e) {
            setError(authErrorMessage(e instanceof Error ? e : null, t));

            return false;
        } finally {
            setPending(false);
        }
    };

    return { pending, error, run };
}

export function useResendConfirmation() {
    const supabase = useAuthClient();

    const searchParams = useSearchParams();

    const { pending, error, run } = useRequestState();

    const [sent, setSent] = useState(false);

    const resend = async (email: string) => {
        const ok = await run(
            async () =>
                (
                    await supabase.auth.resend({
                        type: 'signup',
                        email,
                        options: {
                            emailRedirectTo: callbackUrl(
                                safeNextPath(searchParams.get('next'))
                            ),
                        },
                    })
                ).error
        );

        setSent(ok);
    };

    return { pending, error, sent, resend };
}

export function useEmailSignIn() {
    const supabase = useAuthClient();

    const searchParams = useSearchParams();

    const { pending, error, run } = useRequestState();

    const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(
        null
    );

    const signIn = async (values: SignInValues) => {
        setUnconfirmedEmail(null);

        const ok = await run(async () => {
            const { error: failure } =
                await supabase.auth.signInWithPassword(values);

            if (failure?.code === 'email_not_confirmed')
                setUnconfirmedEmail(values.email);

            return failure;
        });

        if (!ok) return;

        // sets the locale cookie from the profile before the next page is rendered
        await localeApi.get().catch(() => null);
        leaveAuthPage(safeNextPath(searchParams.get('next')));
    };

    return { pending, error, unconfirmedEmail, signIn };
}

export function useEmailSignUp() {
    const supabase = useAuthClient();

    const searchParams = useSearchParams();

    const { pending, error, run } = useRequestState();

    const [sentTo, setSentTo] = useState<string | null>(null);

    const signUp = async ({ displayName, email, password }: SignUpValues) => {
        let signedIn = false;

        let created = false;

        const next = safeNextPath(searchParams.get('next'));

        const ok = await run(async () => {
            const { data, error: failure } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    emailRedirectTo: callbackUrl(next),
                    data: { full_name: displayName },
                },
            });

            signedIn = !!data.session;
            // a taken address answers with a fake user that has no identities
            created = !!data.user?.identities?.length;

            return failure;
        });

        if (!ok) return;

        // projects without email confirmation hand back a session right away
        if (signedIn) {
            if (created) rememberSignUp('email');

            leaveAuthPage(next);

            return;
        }

        if (created) trackEvent({ event: 'sign_up', method: 'email' });

        setSentTo(email);
    };

    return { pending, error, sentTo, signUp, reset: () => setSentTo(null) };
}

export function usePasswordResetRequest() {
    const supabase = useAuthClient();

    const { pending, error, run } = useRequestState();

    const [sentTo, setSentTo] = useState<string | null>(null);

    const send = async (email: string) => {
        const ok = await run(
            async () =>
                (
                    await supabase.auth.resetPasswordForEmail(email, {
                        redirectTo: callbackUrl(RESET_PASSWORD_PATH),
                    })
                ).error
        );

        if (ok) setSentTo(email);
    };

    return { pending, error, sentTo, send };
}

export type PasswordSession = 'checking' | 'ready' | 'missing';

/** Sets a new password for the signed-in user: after a recovery link, or from the account settings. */
export function useUpdatePassword() {
    const supabase = useAuthClient();

    const { pending, error, run } = useRequestState();

    const seed = useAccountSeed();

    const [session, setSession] = useState<PasswordSession>(
        seed ? 'ready' : 'checking'
    );

    const [email, setEmail] = useState<string | null>(seed?.user.email ?? null);

    const [hasPassword, setHasPassword] = useState(seed?.hasPassword ?? false);

    const [done, setDone] = useState(false);

    useEffect(() => {
        let alive = true;

        void supabase.auth.getUser().then(({ data: { user } }) => {
            if (!alive) return;

            setSession(user ? 'ready' : 'missing');
            setEmail(user?.email ?? null);
            setHasPassword(
                !!user?.identities?.some((i) => i.provider === 'email')
            );
        });

        return () => {
            alive = false;
        };
    }, [supabase]);

    const update = async ({ password }: NewPasswordValues) => {
        setDone(false);

        const ok = await run(
            async () => (await supabase.auth.updateUser({ password })).error
        );

        if (ok) {
            setDone(true);
            setHasPassword(true);
        }
    };

    return { session, email, hasPassword, pending, error, done, update };
}

/** Bounces an already signed-in visitor away from the auth screens. */
export function useRedirectIfSignedIn() {
    const supabase = useAuthClient();

    const next = useSearchParams().get('next');

    useEffect(() => {
        void supabase.auth.getUser().then(({ data: { user } }) => {
            if (user) leaveAuthPage(safeNextPath(next));
        });
    }, [supabase, next]);
}

export function useAuthUrlError(): string | null {
    const t = useTranslator('auth');

    const params = useSearchParams();

    const code = params.get('error_code') ?? params.get('error');

    return code ? authErrorMessage(code, t) : null;
}
