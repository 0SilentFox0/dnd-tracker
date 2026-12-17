import type { Locale } from '@/lib/i18n/config';

export const SITE_URL = (
    process.env.NEXT_PUBLIC_SITE_URL ?? 'https://dnd-tracker-omega.vercel.app'
).replace(/\/$/, '');

// off until the public launch: robots.txt disallows everything and pages carry noindex
export const SITE_INDEXING = process.env.SITE_INDEXING === '1';

// working name: the single place to rename the product
export const BRAND = {
    name: 'CritNest',
    short: 'CN',
} as const;

// the landing itself is served by the marketing site (see lib/marketing/zone.ts)
export const LANDING_PATH = { en: '/', uk: '/uk' } as const satisfies Record<
    Locale,
    string
>;

export const LEGAL_DOCS = ['privacy', 'terms', 'refunds', 'cookies'] as const;

export type LegalDoc = (typeof LEGAL_DOCS)[number];

// served by the marketing site (see lib/marketing/zone.ts)
export const LEGAL_PATH = {
    en: {
        privacy: '/privacy',
        terms: '/terms',
        refunds: '/refunds',
        cookies: '/cookies',
    },
    uk: {
        privacy: '/uk/privacy',
        terms: '/uk/terms',
        refunds: '/uk/refunds',
        cookies: '/uk/cookies',
    },
} as const satisfies Record<Locale, Record<LegalDoc, string>>;

export const LEGAL_PATHS: string[] = Object.values(LEGAL_PATH).flatMap((p) =>
    Object.values(p)
);

export const LEGAL_CONTACT_EMAIL = 'privacy@critnest.com';

export const AUTH_SCREENS = [
    '/sign-in',
    '/sign-up',
    '/forgot-password',
    '/reset-password',
];
