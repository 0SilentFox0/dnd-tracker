'use client';

import { useMemo } from 'react';
import { useLocale } from 'next-intl';
import { useQuery } from '@tanstack/react-query';

import { helpKeys } from './keys';

import { helpApi } from '@/lib/api/help';
import type { Locale } from '@/lib/i18n/config';
import { runtimeTranslator } from '@/lib/i18n/translate/runtime-translator';
import { HELP_ARTICLES } from '@/lib/onboarding/help';
import { buildHelpDocs, type HelpDoc } from '@/lib/utils/help';

const NO_DOCS: HelpDoc[] = [];

/** Help texts are a separate chunk per locale, loaded on first use */
export function useHelpTexts(enabled: boolean) {
    const locale = useLocale() as Locale;

    const { data, isError, refetch } = useQuery({
        queryKey: helpKeys.texts(locale),
        queryFn: async (): Promise<Record<string, unknown>> =>
            (await helpApi.texts(locale)).default,
        staleTime: Infinity,
        enabled,
    });

    const docs = useMemo(
        () => (data ? buildHelpDocs(data, HELP_ARTICLES) : NO_DOCS),
        [data]
    );

    const t = useMemo(
        () =>
            data
                ? runtimeTranslator({
                      locale,
                      messages: { help: data },
                      namespace: 'help',
                  })
                : null,
        [data, locale]
    );

    return { docs, t, isError, retry: () => void refetch() };
}
