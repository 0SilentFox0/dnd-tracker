'use client';

import { use, useMemo } from 'react';
import {
    type AbstractIntlMessages,
    NextIntlClientProvider,
    useLocale,
    useMessages,
    useTimeZone,
} from 'next-intl';

import { deepMerge, type Tree } from './deep-merge';
import { type HpRules, withHpWords } from './hp-words';
import { HpRulesContext } from './hp-words-context';

export function ExtendMessages({
    messages,
    hpRules,
    children,
}: {
    messages: AbstractIntlMessages;
    /** Given by the campaign layout; nested scopes inherit it */
    hpRules?: HpRules | null;
    children: React.ReactNode;
}) {
    const outer = useMessages();

    const locale = useLocale();

    const timeZone = useTimeZone();

    const inherited = use(HpRulesContext);

    const rules = hpRules ?? inherited;

    const merged = useMemo(() => {
        const all = deepMerge(outer as Tree, messages as Tree);

        return (
            rules ? withHpWords(all, rules) : all
        ) as AbstractIntlMessages;
    }, [outer, messages, rules]);

    return (
        <NextIntlClientProvider
            locale={locale}
            messages={merged}
            timeZone={timeZone}
        >
            <HpRulesContext value={rules}>{children}</HpRulesContext>
        </NextIntlClientProvider>
    );
}
