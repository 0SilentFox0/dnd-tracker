'use client';

import { useCallback } from 'react';

import { useTranslator } from './use-translator';

import { formatText } from '@/lib/i18n/translate/text-ref';
import type { LogLine } from '@/types/text';

export function useText(): (line: LogLine) => string {
    const t = useTranslator();

    return useCallback((line) => formatText(t, line), [t]);
}
