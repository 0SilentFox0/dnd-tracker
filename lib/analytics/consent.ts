/** Written by the consent banner of the marketing site (critnest-site, src/lib/consent.ts). */
export const CONSENT_COOKIE = 'cn_consent';

/** Carries a sign-up over the redirect that follows it; the next page reports and removes it. */
export const PENDING_SIGN_UP_COOKIE = 'cn_signup';

export const PENDING_SIGN_UP_MAX_AGE = 600;

export const SIGN_UP_METHODS = ['email', 'google'] as const;

export type SignUpMethod = (typeof SIGN_UP_METHODS)[number];

export function readCookie(cookies: string, name: string): string | null {
    const entry = cookies.split('; ').find((c) => c.startsWith(`${name}=`));

    return entry ? entry.slice(name.length + 1) : null;
}

export const hasAnalyticsConsent = (cookies: string): boolean =>
    readCookie(cookies, CONSENT_COOKIE) === 'granted';
