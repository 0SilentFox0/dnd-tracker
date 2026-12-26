import { NextIntlClientProvider } from 'next-intl';

import { loadMessages } from './messages';

import type { Namespace } from '@/lib/i18n/config';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getRequestTimeZone } from '@/lib/i18n/locale/request-time-zone';
import { HtmlLang } from '@/lib/i18n/react/html-lang';

export async function LocaleScope({
    namespaces,
    children,
}: {
    namespaces: readonly Namespace[];
    children: React.ReactNode;
}) {
    const [locale, timeZone] = await Promise.all([
        getRequestLocale(),
        getRequestTimeZone(),
    ]);

    const messages = await loadMessages(locale, namespaces);

    return (
        <NextIntlClientProvider
            locale={locale}
            messages={messages}
            timeZone={timeZone}
        >
            <HtmlLang locale={locale} lock />
            {children}
        </NextIntlClientProvider>
    );
}
