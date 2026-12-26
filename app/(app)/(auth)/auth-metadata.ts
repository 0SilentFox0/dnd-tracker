import type { Metadata } from 'next';

import { SITE_URL } from '@/lib/constants/platform/site';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';

interface AuthMetadataOptions {
    withDescription?: boolean;
    canonical?: string;
    noindex?: boolean;
}

export async function authMetadata(
    section: string,
    { withDescription, canonical, noindex }: AuthMetadataOptions = {}
): Promise<Metadata> {
    const locale = await getRequestLocale();

    const [t, common] = await Promise.all([
        getTranslator(locale, 'auth'),
        getTranslator(locale, 'common'),
    ]);

    return {
        title: `${t(`${section}.title`)} — ${common('app.name')}`,
        ...(withDescription && { description: t(`${section}.metaDescription`) }),
        ...(canonical && { alternates: { canonical: SITE_URL + canonical } }),
        ...(noindex && { robots: { index: false, follow: false } }),
    };
}
