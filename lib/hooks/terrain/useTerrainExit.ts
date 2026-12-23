'use client';

import { useTranslations } from 'next-intl';

import { useConfirm, useUnsavedChangesGuard } from '@/lib/hooks/common';

interface Args {
    /** There are edits the user would lose. */
    dirty: boolean;
    unsaved: boolean;
    busy: boolean;
    close(): void;
}

/** Every way out of the editor: its own Cancel, closing the tab and leaving the page by a link. */
export function useTerrainExit({ dirty, unsaved, busy, close }: Args) {
    const t = useTranslations('terrain.editor.discard');

    const confirm = useConfirm();

    useUnsavedChangesGuard(unsaved || busy);

    return async () => {
        if (busy) return;

        if (dirty) {
            const ok = await confirm({
                title: t('title'),
                description: t('body'),
                confirmLabel: t('confirm'),
                destructive: true,
            });

            if (!ok) return;
        }

        close();
    };
}
