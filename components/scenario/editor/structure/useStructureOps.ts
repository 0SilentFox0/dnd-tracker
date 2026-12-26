'use client';

import { useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';

import type { useEditorSections } from '@/lib/hooks/scenario';
import { scrollToSection } from '@/lib/utils/scenario/sections/section-scroll';

/** The section list next to the page: a press there also moves the page and closes its drawer. */
export function useStructureOps(
    {
        pick,
        move,
        add,
    }: Pick<ReturnType<typeof useEditorSections>, 'pick' | 'move' | 'add'>,
    {
        isHero,
        onPickSection,
    }: { isHero: boolean; onPickSection?: (id: string) => void }
) {
    const t = useTranslations('scenario.editor');

    const addSection = useCallback(
        () => add(isHero ? t('newChapter') : t('newSection')),
        [add, isHero, t]
    );

    const ops = useMemo(
        () => ({
            pick: (id: string) => {
                pick(id);
                onPickSection?.(id);
                scrollToSection(id);
            },
            move,
            add: () => {
                const id = addSection();

                // closes the scenes drawer and expands the section
                if (id) onPickSection?.(id);
            },
        }),
        [pick, move, addSection, onPickSection]
    );

    return { addSection, ops };
}
