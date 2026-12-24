'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';

import { useConfirm } from '@/lib/hooks/common';

type Draft = {
    flush: () => Promise<boolean>;
    abandon: () => void;
    hasUnsavedChanges: () => boolean;
};

/** What the edit session may ask of the mounted editor. */
export type EditorHandle = {
    flush: () => Promise<boolean>;
    hasUnsavedChanges?: () => boolean;
    finish?: () => Promise<void>;
};

/** Leaving the editor: saves first, asks when something would be lost. */
export function useEditorFinish(
    draft: Draft,
    {
        formDirty,
        onExit,
        onDraftReady,
    }: {
        formDirty: boolean;
        onExit: () => void;
        onDraftReady?: (handle: EditorHandle) => void;
    }
) {
    const t = useTranslations('scenario.editor');

    const confirm = useConfirm();

    const finishing = useRef(false);

    const finish = async () => {
        if (finishing.current) return;

        finishing.current = true;

        try {
            const saved = await draft.flush();

            if (!saved || formDirty) {
                const leave = await confirm({
                    title: t('unsavedExit'),
                    confirmLabel: t('exit'),
                });

                if (!leave) return;

                if (!saved) draft.abandon();
            }

            onExit();
        } finally {
            finishing.current = false;
        }
    };

    const latestFinish = useRef(finish);

    useEffect(() => {
        latestFinish.current = finish;
    });

    const { flush, hasUnsavedChanges } = draft;

    useEffect(() => {
        onDraftReady?.({
            flush,
            hasUnsavedChanges,
            finish: () => latestFinish.current(),
        });
    }, [onDraftReady, flush, hasUnsavedChanges]);

    return finish;
}
