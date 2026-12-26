import { createTranslator } from 'use-intl/core';

import type { Translator } from './translator';

import type { Locale } from '@/lib/i18n/config';

type LooseMessages = NonNullable<
    Parameters<typeof createTranslator>[0]['messages']
>;

/** A translator over messages known only at run time; a missing key answers with its full path. */
export function runtimeTranslator({
    locale,
    messages,
    namespace,
}: {
    locale: Locale;
    messages: Record<string, unknown>;
    namespace?: string;
}): Translator {
    const t = createTranslator<LooseMessages>({
        locale,
        messages,
        getMessageFallback: ({ key }) => key,
        onError: () => {},
    });

    const full = (key: string) => (namespace ? `${namespace}.${key}` : key);

    const translate = (key: string, values?: Record<string, string | number>) =>
        t(full(key), values);

    return Object.assign(translate, {
        has: (key: string) => t.has(full(key)),
        raw: (key: string): unknown => t.raw(full(key)),
    });
}
