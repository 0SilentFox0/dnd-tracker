'use client';

import { useFormatter } from 'next-intl';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { RulesVersionSummary } from '@/types/rules-history';

export type SectionLabel = (section: string) => string;

export function useVersionLabels(labelOf: SectionLabel) {
    const t = useTranslator('rulesBuilder');

    const format = useFormatter();

    const date = (version: RulesVersionSummary) =>
        format.dateTime(new Date(version.updatedAt), {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
        });

    const who = (version: RulesVersionSummary): string => {
        const { source, author, restoredFrom } = version;

        if (source === 'initial' || source === 'external')
            return t(`history.source.${source}`);

        const name = author?.displayName ?? t('history.deletedUser');

        if (source === 'dm') return name;

        const origin =
            source === 'rollback' && restoredFrom
                ? t('history.rollbackFrom', { number: restoredFrom })
                : t(`history.source.${source}`);

        return `${name} · ${origin}`;
    };

    const sections = (changed: readonly string[]): string[] =>
        [...new Set(changed.map((path) => path.split('.')[0]))].map(labelOf);

    return { date, who, sections };
}
