import { negotiateLocale } from './resolve-locale';

import { LANDING_PATH, LEGAL_DOCS, LEGAL_PATH } from '@/lib/constants/site';

// only an explicit preference moves `/` off English: crawlers without Accept-Language keep the x-default page
export function landingRedirectTarget(input: {
    pathname: string;
    cookie?: string | null;
    acceptLanguage?: string | null;
}): string | null {
    const legalDoc = LEGAL_DOCS.find(
        (doc) => LEGAL_PATH.en[doc] === input.pathname
    );

    if (input.pathname !== LANDING_PATH.en && !legalDoc) return null;

    const locale = negotiateLocale({
        cookie: input.cookie,
        acceptLanguage: input.acceptLanguage,
    });

    if (!locale || locale === 'en') return null;

    return legalDoc ? LEGAL_PATH[locale][legalDoc] : LANDING_PATH[locale];
}
