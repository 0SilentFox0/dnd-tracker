'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

import '@/app/globals.css';
import {
    CrashState,
    type CrashTexts,
} from '@/components/common/states/CrashState';
import { Button } from '@/components/ui/button';
import { readLocaleCookie } from '@/lib/i18n/client-cookie';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config';
import { resolveLocale } from '@/lib/i18n/resolve-locale';

type GlobalCrashTexts = CrashTexts & { campaigns: string };

// shown until the locale file loads, and for good when it does not
const BUILT_IN: GlobalCrashTexts = {
    title: 'Something went wrong',
    retry: 'Try again',
    campaigns: 'To campaigns',
};

const LOADERS: Partial<Record<Locale, () => Promise<GlobalCrashTexts>>> = {
    uk: () =>
        import('@/messages/uk/common.json').then(
            ({ default: { states, notFound } }) => ({
                title: states.error,
                retry: states.retry,
                campaigns: notFound.campaigns,
            })
        ),
};

const NO_UPDATES = () => () => undefined;

const readLocale = () =>
    resolveLocale({
        cookie: readLocaleCookie(),
        acceptLanguage: navigator.languages.join(','),
    });

export default function GlobalError({
    error,
}: {
    error: Error & { digest?: string };
}) {
    const locale = useSyncExternalStore(
        NO_UPDATES,
        readLocale,
        () => DEFAULT_LOCALE
    );

    const [texts, setTexts] = useState(BUILT_IN);

    useEffect(() => {
        LOADERS[locale]?.().then(setTexts, () => undefined);
    }, [locale]);

    return (
        <html lang={texts === BUILT_IN ? 'en' : locale} className="dark">
            <body className="flex min-h-dvh items-center justify-center p-4 antialiased">
                <title>{texts.title}</title>
                <main className="w-full max-w-xl">
                    <CrashState
                        texts={texts}
                        digest={error.digest}
                        onRetry={() => window.location.reload()}
                    >
                        {/* the router may be what failed, so this is a full navigation */}
                        <Button
                            variant="outline"
                            onClick={() => window.location.assign('/campaigns')}
                        >
                            {texts.campaigns}
                        </Button>
                    </CrashState>
                </main>
            </body>
        </html>
    );
}
