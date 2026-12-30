'use client';

import { type ComponentType, type ReactNode, useEffect, useState } from 'react';
import { type AbstractIntlMessages, useLocale } from 'next-intl';

import { ExtendMessages } from './extend-messages';

import type { Locale } from '@/lib/i18n/config';

type Loader = () => Promise<{ default: AbstractIntlMessages }>;

/** Explicit paths, so that each file is a chunk of its own */
const LOADERS = {
    actionBudgets: {
        uk: () => import('@/messages/uk/actionBudgets.json'),
        en: () => import('@/messages/en/actionBudgets.json'),
    },
    rulesWeight: {
        uk: () => import('@/messages/uk/rulesWeight.json'),
        en: () => import('@/messages/en/rulesWeight.json'),
    },
    rulesSimulator: {
        uk: () => import('@/messages/uk/rulesSimulator.json'),
        en: () => import('@/messages/en/rulesSimulator.json'),
    },
    rulePresets: {
        uk: () => import('@/messages/uk/rulePresets.json'),
        en: () => import('@/messages/en/rulePresets.json'),
    },
    battle: {
        uk: () => import('@/messages/uk/battle.json'),
        en: () => import('@/messages/en/battle.json'),
    },
    richPage: {
        uk: () => import('@/messages/uk/richPage.json'),
        en: () => import('@/messages/en/richPage.json'),
    },
    ruleBook: {
        uk: () => import('@/messages/uk/ruleBook.json'),
        en: () => import('@/messages/en/ruleBook.json'),
    },
    scenario: {
        uk: () => import('@/messages/uk/scenario.json'),
        en: () => import('@/messages/en/scenario.json'),
    },
} satisfies Record<string, Record<Locale, Loader>>;

export type OnDemandNamespace = keyof typeof LOADERS;

const cache = new Map<string, Promise<AbstractIntlMessages>>();

function load(
    locale: Locale,
    namespace: OnDemandNamespace
): Promise<AbstractIntlMessages> {
    const key = `${locale}/${namespace}`;

    let hit = cache.get(key);

    if (!hit) {
        const loader: Loader = LOADERS[namespace][locale];

        hit = loader().then((m) => ({ [namespace]: m.default }));
        hit.catch(() => cache.delete(key));
        cache.set(key, hit);
    }

    return hit;
}

/**
 * A component loaded together with the texts it reads, outside the route's scope.
 * The route guard reads this call: `namespace` counts only for code reached through this `import()`.
 * An effect rather than Suspense: a suspended lazy section stalls React's test `act`.
 */
export function onDemand<P extends object>(
    namespace: OnDemandNamespace | readonly OnDemandNamespace[],
    component: () => Promise<ComponentType<P>>,
    fallback: ReactNode = null
): ComponentType<P> {
    return function OnDemand(props: P) {
        const locale = useLocale();

        const [loaded, setLoaded] = useState<
            | { Component: ComponentType<P>; messages: AbstractIntlMessages }
            | { error: unknown }
        >();

        useEffect(() => {
            let live = true;

            Promise.all([
                component(),
                ...[namespace].flat().map((ns) => load(locale, ns)),
            ]).then(
                ([Component, ...parts]) => {
                    const messages = Object.assign(
                        {},
                        ...parts
                    ) as AbstractIntlMessages;

                    if (live) setLoaded({ Component, messages });
                },
                (error: unknown) => {
                    if (live) setLoaded({ error });
                }
            );

            return () => {
                live = false;
            };
        }, [locale]);

        if (!loaded) return fallback;

        if ('error' in loaded) throw loaded.error;

        return (
            <ExtendMessages messages={loaded.messages}>
                <loaded.Component {...props} />
            </ExtendMessages>
        );
    };
}
