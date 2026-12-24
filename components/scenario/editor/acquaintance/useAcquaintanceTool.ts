'use client';

import { useState } from 'react';
import type { Editor } from '@tiptap/core';

import {
    type AcquaintanceDialogTarget,
    acquaintanceTargetFor,
} from './acquaintance-target';

import { useLastDefined } from '@/lib/hooks/common';

type Session = {
    target: AcquaintanceDialogTarget;
    range: { from: number; to: number };
};

/** The acquaintance dialog of the open cell: opened on the selected words, it puts a mention in their place. */
export function useAcquaintanceTool({
    cell,
    pageId,
    draft,
    onInserted,
}: {
    cell: { editor: Editor | null; active: { sectionId: string } | null };
    pageId: string;
    draft: {
        hasUnsavedChanges: () => boolean;
        flush: () => Promise<boolean>;
    };
    onInserted: () => void;
}) {
    const { editor, active } = cell;

    const [session, setSession] = useState<Session | null>(null);

    const shown = useLastDefined(session);

    const start = async () => {
        if (!editor || !active) return;

        const next = acquaintanceTargetFor(editor, {
            pageId,
            sectionId: active.sectionId,
        });

        // the server checks the section exists in the saved page, so a just-added section must be saved first
        if (draft.hasUnsavedChanges() && !(await draft.flush())) return;

        setSession(next);
    };

    const insert = ({ id, label }: { id: string; label: string }) => {
        if (!editor || !session) return;

        editor
            .chain()
            .focus()
            .insertContentAt(session.range, {
                type: 'mention',
                attrs: { id, label, type: 'acquaintance' },
            })
            .run();
        onInserted();
    };

    return {
        isOpen: !!session,
        target: shown?.target ?? null,
        start,
        insert,
        close: () => setSession(null),
    };
}
