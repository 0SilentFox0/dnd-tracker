'use client';

import { type Dispatch, useEffect, useLayoutEffect, useRef } from 'react';

import { SLIDE_UNDO_LIMIT } from '@/lib/constants/media/show';
import { useUndoStack } from '@/lib/hooks/common/forms/useUndoStack';
import type { DeckDraftAction } from '@/lib/utils/show/deck-draft';
import { withLayers } from '@/lib/utils/show/layers/draft-layers';
import type { Slide } from '@/types/media/show';
import type { SlideLayer } from '@/types/media/show-layers';

export interface SlideUndo {
    run(...actions: DeckDraftAction[]): void;
    undo(): void;
    redo(): void;
    canUndo: boolean;
    canRedo: boolean;
}

export function useSlideUndo(
    editor: { dispatch: Dispatch<DeckDraftAction>; epoch: number },
    slide: Slide | null
): SlideUndo {
    const stack = useUndoStack<SlideLayer[]>({ limit: SLIDE_UNDO_LIMIT });

    const current = useRef(slide);

    useLayoutEffect(() => {
        current.current = slide;
    });

    const { clear } = stack;

    const { dispatch, epoch } = editor;

    // save bumps the revision only, so Ctrl+S then Ctrl+Z still undoes
    useEffect(() => clear(), [slide?.id, epoch, clear]);

    const run = (...actions: DeckDraftAction[]) => {
        if (!current.current || !actions.length) return;

        stack.push(current.current.layers ?? []);
        actions.forEach((a) => dispatch(a));
    };

    const step = (pop: (counterpart: SlideLayer[]) => SlideLayer[] | undefined) => {
        const now = current.current;

        const entry = now && pop(now.layers ?? []);

        if (now && entry)
            dispatch({ type: 'replace', slide: withLayers(now, entry) });
    };

    return {
        run,
        undo: () => step(stack.undo),
        redo: () => step(stack.redo),
        canUndo: stack.canUndo,
        canRedo: stack.canRedo,
    };
}
