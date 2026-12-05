'use client';

import { useMemo } from 'react';
import {
    type AbstractIntlMessages,
    NextIntlClientProvider,
    useLocale,
    useMessages,
    useTimeZone,
} from 'next-intl';

type Tree = Record<string, unknown>;

const isTree = (v: unknown): v is Tree =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

const deepMerge = (base: Tree, over: Tree): Tree =>
    Object.fromEntries([
        ...Object.entries(base).filter(([k]) => !(k in over)),
        ...Object.entries(over).map(([k, v]) => {
            const cur = base[k];

            return [k, isTree(cur) && isTree(v) ? deepMerge(cur, v) : v];
        }),
    ]);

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
