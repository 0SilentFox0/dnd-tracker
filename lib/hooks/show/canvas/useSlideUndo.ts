'use client';

import { type Dispatch, useEffect, useLayoutEffect, useRef } from 'react';

import { SLIDE_UNDO_LIMIT } from '@/lib/constants/show';
import { useUndoStack } from '@/lib/hooks/common/useUndoStack';
import type { DeckDraftAction } from '@/lib/utils/show/deck-draft';
import type { Slide } from '@/types/show';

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
    const stack = useUndoStack<Slide>({ limit: SLIDE_UNDO_LIMIT });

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

        stack.push(current.current);
        actions.forEach((a) => dispatch(a));
    };

    const step = (pop: (counterpart: Slide) => Slide | undefined) => {
        const entry = current.current && pop(current.current);

        if (entry) dispatch({ type: 'replace', slide: entry });
    };

    return {
        run,
        undo: () => step(stack.undo),
        redo: () => step(stack.redo),
        canUndo: stack.canUndo,
        canRedo: stack.canRedo,
    };
}
