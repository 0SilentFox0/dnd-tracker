'use client';

import { useState } from 'react';

import { useUiLayout } from './useUiLayout';

import { useUndoStack } from '@/lib/hooks/common/forms/useUndoStack';
import {
    draftOf,
    type LayoutDraft,
    layoutOf,
} from '@/lib/utils/battle/hud-layout';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { UiLayout, UiLayoutView } from '@/types/battle/interface';

const UNDO_LIMIT = 50;

/** The unsaved edits over the stored layout, with their history */
export function useLayoutDraft(campaignId: string) {
    const stored = useUiLayout(campaignId);

    // `base` is the version the edits started from: a save over a newer one is a conflict
    const [edited, setEdited] = useState<
        (LayoutDraft & { base: number }) | null
    >(null);

    const history = useUndoStack<LayoutDraft>({ limit: UNDO_LIMIT });

    const { blocks, actions } = edited ?? draftOf(stored.layout);

    const current: LayoutDraft = { blocks, actions };

    const show = (next: LayoutDraft) =>
        setEdited({ ...next, base: edited?.base ?? stored.version });

    const step = (take: (now: LayoutDraft) => LayoutDraft | undefined) => {
        const next = take(current);

        if (next) show(next);
    };

    return {
        current,
        /** what a save would send, null when nothing differs from the stored layout */
        unsaved:
            edited &&
            !jsonEqual(layoutOf(edited), layoutOf(draftOf(stored.layout)))
                ? { layout: layoutOf(edited), base: edited.base }
                : null,
        apply(next: LayoutDraft) {
            if (jsonEqual(next, current)) return;

            history.push(current);
            show(next);
        },
        /** edits made while the save was on its way stay, now on top of it */
        saved(view: UiLayoutView, sent: UiLayout['battle'] | null) {
            setEdited((draft) =>
                draft && !jsonEqual(layoutOf(draft), sent)
                    ? { ...draft, base: view.version }
                    : null
            );
        },
        dropped() {
            setEdited(null);
            history.clear();
        },
        undo: () => step(history.undo),
        redo: () => step(history.redo),
        canUndo: history.canUndo,
        canRedo: history.canRedo,
    };
}
