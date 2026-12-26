import { runtimeTranslator } from './runtime-translator';

import { type Locale, type Namespace, NAMESPACES } from '@/lib/i18n/config';
import { loadMessages } from '@/lib/i18n/scopes/messages';
import { mergedInto } from '@/lib/utils/rules/systems/meta';

export interface Translator {
    (key: string, values?: Record<string, string | number>): string;
    has(key: string): boolean;
    raw(key: string): unknown;
}

export async function getTranslator(
    locale: Locale,
    namespace?: Namespace
): Promise<Translator> {
    const messages = await loadMessages(
        locale,
        namespace
            ? ([namespace, ...mergedInto(namespace)] as Namespace[])
            : NAMESPACES,
        { addOnly: true }
    );

    return runtimeTranslator({ locale, messages, namespace });
}
