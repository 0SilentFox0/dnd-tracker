'use client';

import { type ReactNode, useCallback } from 'react';
import { useTranslations } from 'next-intl';

import { formatText } from './text-ref';
import { useTranslator } from './use-translator';

import type { TextRef } from '@/types/text';

type RichValues = Record<string, unknown>;

// next-intl's typed keys reject runtime refs; the cast stays in this one place
export function useRichText(): (
    ref: TextRef,
    values?: RichValues
) => ReactNode {
    const rich = useTranslations().rich as unknown as (
        key: string,
        values: RichValues
    ) => ReactNode;

    const t = useTranslator();

    return useCallback(
        (ref, values = {}) => {
            const params = Object.fromEntries(
                Object.entries(ref.params ?? {}).map(([k, v]) => [
                    k,
                    typeof v === 'object' ? formatText(t, v) : v,
                ])
            );

            return rich(ref.message, { ...params, ...values });
        },
        [rich, t]
    );
}
