'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/core';

import type { MentionSources } from './rich-text/RichTextEditor';
import type { ActiveCell, SectionEditOps } from './rows/ScenarioEditorRow';

import { useConfirm } from '@/lib/hooks/common';

/** The one cell with a live editor in it, and the stable operations its rows call. */
export function useEditorCell({
    setContent,
    onPick,
    mentions: { search, autoIndex },
}: {
    setContent: SectionEditOps['setContent'];
    onPick: (sectionId: string) => void;
    mentions: MentionSources;
}) {
    const t = useTranslations('scenario.editor');

    const tActions = useTranslations('common.actions');

    const confirm = useConfirm();

    const [active, setActive] = useState<ActiveCell | null>(null);

    const [editor, setEditor] = useState<Editor | null>(null);

    const ops = useMemo<SectionEditOps>(
        () => ({
            setContent,
            confirmRemove: async (title, apply) => {
                if (
                    await confirm({
                        title,
                        description: t('removeHint'),
                        confirmLabel: tActions('delete'),
                    })
                )
                    apply();
            },
            onActivate: (cell) => {
                setActive(cell);
                onPick(cell.sectionId);
            },
            onReady: setEditor,
            mentions: { search, autoIndex },
        }),
        [setContent, onPick, confirm, t, tActions, search, autoIndex]
    );

    return { active, editor, ops };
}
