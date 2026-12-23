'use client';

import { useSyncExternalStore } from 'react';
import { NextIntlClientProvider } from 'next-intl';

import { readBrowserLocale } from './browser-locale';
import { DEFAULT_LOCALE, type Locale, LOCALE_CHANGE_EVENT } from './config';
import { HtmlLang } from './html-lang';
import {
    useBrowserTimeZone,
    useSyncTimeZoneCookie,
} from './use-time-zone-cookie';

type Messages = Record<string, unknown>;

function subscribe(onChange: () => void) {
    window.addEventListener(LOCALE_CHANGE_EVENT, onChange);

    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, onChange);
}

export function ClientLocaleProvider({
    messages,
    children,
}: {
    messages: Record<Locale, Messages>;
    children: React.ReactNode;
}) {
    const locale = useSyncExternalStore(
        subscribe,
        readBrowserLocale,
        () => DEFAULT_LOCALE
    );

    const timeZone = useBrowserTimeZone();

    useSyncTimeZoneCookie();

    return (
        <NextIntlClientProvider
            locale={locale}
            messages={messages[locale]}
            timeZone={timeZone}
        >
            <HtmlLang locale={locale} />
            {children}
        </NextIntlClientProvider>
    );
}
