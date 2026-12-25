'use client';

import { useMemo } from 'react';
import {
    type AbstractIntlMessages,
    NextIntlClientProvider,
    useLocale,
    useMessages,
    useTimeZone,
} from 'next-intl';

import { deepMerge, type Tree } from './deep-merge';

export function ExtendMessages({
    messages,
    children,
}: {
    messages: AbstractIntlMessages;
    children: React.ReactNode;
}) {
    const outer = useMessages();

    const locale = useLocale();

    const timeZone = useTimeZone();

    const merged = useMemo(
        () =>
            deepMerge(outer as Tree, messages as Tree) as AbstractIntlMessages,
        [outer, messages]
    );

    return (
        <NextIntlClientProvider
            locale={locale}
            messages={merged}
            timeZone={timeZone}
        >
            {children}
        </NextIntlClientProvider>
    );
}
