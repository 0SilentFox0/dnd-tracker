'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import type { BookSectionId, BookSectionView } from '@/types/rule-book';

/** Sections that exist in every campaign */
const ALWAYS: readonly BookSectionId[] = ['system', 'settings'];

export function useBookNotes(
    sections: BookSectionView[]
): Partial<Record<BookSectionId, string[]>> {
    const t = useTranslations('ruleBook');

    return useMemo(() => {
        const last = sections[sections.length - 1].id;

        const empty = sections.every((s) => ALWAYS.includes(s.id));

        return {
            ...(empty && { system: [t('empty')] }),
            [last]: [
                ...(empty && last === 'system' ? [t('empty')] : []),
                t('footnote'),
            ],
        };
    }, [sections, t]);
}
