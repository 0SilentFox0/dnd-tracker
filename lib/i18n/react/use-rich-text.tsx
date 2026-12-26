'use client';

import { type ReactNode, useCallback } from 'react';

import { useRichTranslator } from './use-translator';

import { formatText } from '@/lib/i18n/translate/text-ref';
import type { TextRef } from '@/types/text';

type RichValues = Record<string, unknown>;

export function useRichText(): (
    ref: TextRef,
    values?: RichValues
) => ReactNode {
    const t = useRichTranslator();

    return useCallback(
        (ref, values = {}) => {
            const params = Object.fromEntries(
                Object.entries(ref.params ?? {}).map(([k, v]) => [
                    k,
                    typeof v === 'object' ? formatText(t, v) : v,
                ])
            );

            return t.rich(ref.message, { ...params, ...values });
        },
        [t]
    );
}
