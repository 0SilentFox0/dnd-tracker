'use client';

import { useState } from 'react';

import { useUiLayout } from './useUiLayout';

import { useUndoStack } from '@/lib/hooks/common/forms/useUndoStack';
import {
    draftOfPart,
    partOfDraft,
    type ScreenDraft,
    type ScreenPart,
} from '@/lib/utils/common/hud-layout/screen-draft';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { UiLayout, UiLayoutView } from '@/types/battle/interface';

const UNDO_LIMIT = 50;

/** The unsaved edits of one screen over its stored layout, with their history */
export function useLayoutDraft<Id extends string>(
    campaignId: string,
    screen: {
        read(layout: UiLayout): ScreenPart<Id> | undefined;
        actions?: readonly string[];
    }
) {
    const stored = useUiLayout(campaignId);

    const orderable = screen.actions ?? [];

    const saved = draftOfPart(
        stored.layout ? screen.read(stored.layout) : null,
        orderable
    );

    // `base` is the version the edits started from: a save over a newer one is a conflict
    const [edited, setEdited] = useState<
        (ScreenDraft<Id> & { base: number }) | null
    >(null);

    const history = useUndoStack<ScreenDraft<Id>>({ limit: UNDO_LIMIT });

    const { blocks, actions, parts } = edited ?? saved;

    const current: ScreenDraft<Id> = { blocks, actions, parts };

    const show = (next: ScreenDraft<Id>) =>
        setEdited({ ...next, base: edited?.base ?? stored.version });

    const step = (
        take: (now: ScreenDraft<Id>) => ScreenDraft<Id> | undefined
    ) => {
        const next = take(current);

        if (next) show(next);
    };

    const part = edited && partOfDraft(edited, orderable);

    return {
        current,
        /** nothing of the screen differs from «standard» */
        clean: !partOfDraft(current, orderable),
        /** what a save would send, null when nothing differs from the stored layout */
        unsaved:
            edited && !jsonEqual(part, partOfDraft(saved, orderable))
                ? { layout: part, base: edited.base }
                : null,
        standard(): ScreenDraft<Id> {
            return draftOfPart<Id>(null, orderable);
        },
        /** `merge`: part of the previous step, as the ticks of one slider gesture */
        apply(next: ScreenDraft<Id>, merge = false) {
            if (jsonEqual(next, current)) return;

            if (!merge) history.push(current);

            show(next);
        },
        /** edits made while the save was on its way stay, now on top of it */
        saved(view: UiLayoutView, sent: ScreenPart<Id> | null) {
            setEdited((draft) =>
                draft && !jsonEqual(partOfDraft(draft, orderable), sent)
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
