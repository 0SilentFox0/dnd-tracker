'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useConfirm } from '@/lib/hooks/common';
import { EMPTY_DOC, isDocEmpty } from '@/lib/utils/scenario/doc';
import type { LoreChapter, LoreTemplate } from '@/types/campaign/lore';

/** The open chapter of the lore draft and what may be done with the chapters */
export function useLoreChapters(
    chapters: LoreChapter[],
    setChapters: (chapters: LoreChapter[]) => void,
    initialId?: string
) {
    const t = useTranslations('ruleBook.lore');

    const confirm = useConfirm();

    const [selectedId, setSelectedId] = useState(initialId ?? chapters[0]?.id);

    const chapter = chapters.find((c) => c.id === selectedId) ?? chapters[0];

    const index = chapter ? chapters.indexOf(chapter) : -1;

    const titleOf = ({ title, template }: LoreChapter) =>
        title.trim() || (template ? t(`templates.${template}`) : '');

    const change = (id: string, patch: Partial<LoreChapter>) =>
        setChapters(
            chapters.map((c) => (c.id === id ? { ...c, ...patch } : c))
        );

    const add = (template?: LoreTemplate) => {
        const added: LoreChapter = template
            ? { id: template, template, title: '', doc: EMPTY_DOC }
            : {
                  id: crypto.randomUUID(),
                  title: t('editor.newChapter'),
                  doc: EMPTY_DOC,
              };

        setChapters([...chapters, added]);
        setSelectedId(added.id);
    };

    const move = (by: -1 | 1) => {
        const next = [...chapters];

        const [moved] = next.splice(index, 1);

        if (!moved) return;

        next.splice(index + by, 0, moved);
        setChapters(next);
    };

    const remove = async (target: LoreChapter) => {
        if (
            !isDocEmpty(target.doc) &&
            !(await confirm({
                title: t('editor.removeTitle', { title: titleOf(target) }),
                description: t('editor.removeHint'),
                confirmLabel: t('editor.remove'),
                destructive: true,
            }))
        )
            return;

        const rest = chapters.filter((c) => c.id !== target.id);

        setChapters(rest);
        setSelectedId((rest[index] ?? rest[index - 1])?.id);
    };

    return {
        chapter,
        index,
        titleOf,
        actions: { select: setSelectedId, change, add, move, remove },
    };
}
