'use client';

import { useCallback } from 'react';

import { useRemovedSlides } from './deck-editor/useRemovedSlides';
import { useSlideChoice } from './deck-editor/useSlideChoice';
import type { useDeckEditor } from './useDeckEditor';

import { clamp } from '@/lib/utils/common/clamp';

export function useDeckWorkspace({
    draft: { slides },
    dispatch,
    revision,
}: ReturnType<typeof useDeckEditor>) {
    const { toasts, dismiss, offerUndo } = useRemovedSlides(slides, revision);

    const { selected, index, choose } = useSlideChoice(slides, revision);

    const selectedId = selected?.id ?? null;

    const select = useCallback((id: string) => choose(id), [choose]);

    const step = useCallback(
        (dir: -1 | 1) => {
            const next = slides[clamp(index + dir, 0, slides.length - 1)];

            if (next) choose(next.id);
        },
        [slides, index, choose]
    );

    const removeWithUndo = useCallback(
        (id: string) => {
            const at = slides.findIndex((s) => s.id === id);

            const slide = slides[at];

            if (!slide) return;

            const neighbour = slides[at + 1] ?? slides[at - 1];

            dispatch({ type: 'remove', id });

            if (selectedId === id)
                choose(neighbour?.id ?? null, clamp(at, 0, slides.length - 2));

            offerUndo(id, () => {
                dispatch({ type: 'add', slides: [slide] });
                dispatch({ type: 'moveTo', id, index: at });
                choose(id);
            });
        },
        [slides, selectedId, dispatch, choose, offerUndo]
    );

    return {
        selectedId,
        selected,
        index,
        select,
        step,
        removeWithUndo,
        toasts,
        dismissToast: dismiss,
    };
}
