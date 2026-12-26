'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import type { Namespace } from '@/lib/i18n/config';
import type { Translator } from '@/lib/i18n/translate/translator';

export interface RichTranslator extends Translator {
    rich(key: string, values: Record<string, unknown>): ReactNode;
}

/** next-intl types its keys by the catalog and rejects the ones known only at run time (`errors.${code}`, issue.message, stored refs): this is the one place that lets them in. */
export const useRichTranslator = (namespace?: Namespace): RichTranslator =>
    useTranslations(namespace as Namespace) as unknown as RichTranslator;

export const useTranslator = (namespace?: Namespace): Translator =>
    useRichTranslator(namespace);
