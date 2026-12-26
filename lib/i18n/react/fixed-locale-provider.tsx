'use client';

import { useEffect } from 'react';
import { NextIntlClientProvider } from 'next-intl';

import { HtmlLang } from './html-lang';

import {
    APP_TIME_ZONE,
    type Locale,
    LOCALE_CHANGE_EVENT,
} from '@/lib/i18n/config';
import {
    readLocaleCookie,
    writeLocaleCookie,
} from '@/lib/i18n/locale/client-cookie';

// client-side so the server render stays static (the server provider reads request config)
export function FixedLocaleProvider({
    locale,
    children,
}: {
    locale: Locale;
    children: React.ReactNode;
}) {
    useEffect(() => {
        if (readLocaleCookie()) return;

        // the language the visitor read the landing in becomes their choice for sign-up
        writeLocaleCookie(locale);
        window.dispatchEvent(new Event(LOCALE_CHANGE_EVENT));
    }, [locale]);

    return (
        <NextIntlClientProvider
            locale={locale}
            messages={{}}
            timeZone={APP_TIME_ZONE}
        >
            <HtmlLang locale={locale} lock />
            {children}
        </NextIntlClientProvider>
    );
}
