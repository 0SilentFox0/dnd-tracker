import { deepMerge, isTree as isPlainObject } from './deep-merge';
import { localSource } from './local-source';

import {
    DEFAULT_LOCALE,
    type Locale,
    LOCALES,
    type Namespace,
} from '@/lib/i18n/config';
import { WHATS_NEW_SHOWN } from '@/lib/onboarding/whats-new';
import { MERGES } from '@/lib/utils/rules/systems/meta';

type Messages = Record<string, unknown>;

async function loadMessagesRaw(
    locale: Locale,
    namespaces: readonly Namespace[]
): Promise<Messages> {
    const entries = await Promise.all(
        namespaces.map(async (namespace) => {
            const own = await localSource.load(locale, namespace);

            if (locale === DEFAULT_LOCALE) return [namespace, own] as const;

            return [
                namespace,
                deepMerge(
                    await localSource.load(DEFAULT_LOCALE, namespace),
                    own
                ),
            ] as const;
        })
    );

    return Object.fromEntries(entries);
}

/** `addOnly` is for a caller with no campaign: a module adds its keys, the core words stay */
export async function loadMessages(
    locale: Locale,
    namespaces: readonly Namespace[],
    { addOnly = false }: { addOnly?: boolean } = {}
): Promise<Messages> {
    const loaded = await loadMessagesRaw(locale, namespaces);

    for (const [source, target] of MERGES) {
        const own = loaded[source];

        if (!isPlainObject(own)) continue;

        delete loaded[source];

        const base = isPlainObject(loaded[target]) ? loaded[target] : {};

        loaded[target] = addOnly ? deepMerge(own, base) : deepMerge(base, own);
    }

    return loaded;
}

export function trimWhatsNew(messages: Messages): Messages {
    const whatsNew = messages.whatsNew;

    if (!isPlainObject(whatsNew)) return messages;

    const shown = new Set(WHATS_NEW_SHOWN.map((entry) => entry.id));

    return {
        ...messages,
        whatsNew: Object.fromEntries(
            Object.entries(whatsNew).filter(
                ([key]) => key === 'ui' || shown.has(key)
            )
        ),
    };
}

export async function loadStaticMessages(
    namespaces: readonly Namespace[]
): Promise<Record<Locale, Messages>> {
    const entries = await Promise.all(
        LOCALES.map(
            async (locale) =>
                [
                    locale,
                    trimWhatsNew(await loadMessages(locale, namespaces)),
                ] as const
        )
    );

    return Object.fromEntries(entries) as Record<Locale, Messages>;
}
