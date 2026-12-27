import { createElement } from 'react';

import { makeT } from './mock-t';

type NextIntl = typeof import('next-intl');

let realIntl = false;

/** Replaces `vi.unmock('next-intl')`: the file renders with the real library, and stays in shared workers. Reset after each file by vitest-setup.ts. */
export function enableRealIntl() {
    realIntl = true;
}

export function resetRealIntl() {
    realIntl = false;
}

const keyFormatter = {
    number: (value: number) => String(value),
    dateTime: (value: Date | number) => new Date(value).toISOString(),
    relativeTime: (value: Date | number) => String(value),
    list: (values: Iterable<string>) => [...values].join(', '),
};

/** The global next-intl mock: hooks return keys and the provider passes children through, unless the file called enableRealIntl. */
export function switchableNextIntl(real: NextIntl) {
    return {
        ...real,
        NextIntlClientProvider: (
            props: Parameters<NextIntl['NextIntlClientProvider']>[0]
        ) =>
            realIntl
                ? createElement(real.NextIntlClientProvider, props)
                : props.children,
        useTranslations: (
            namespace?: Parameters<NextIntl['useTranslations']>[0]
        ): unknown => {
            // not a conditional: comparing the two translators takes tsc minutes
            if (realIntl) return real.useTranslations(namespace);

            return makeT(namespace);
        },
        useMessages: () => (realIntl ? real.useMessages() : {}),
        useTimeZone: () => (realIntl ? real.useTimeZone() : undefined),
        useLocale: () => (realIntl ? real.useLocale() : 'uk'),
        useFormatter: () => (realIntl ? real.useFormatter() : keyFormatter),
    };
}
