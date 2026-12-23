'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';

import { MAX_SLIDES_PER_DECK } from '@/lib/constants/show';
import { useToasts } from '@/lib/hooks/common';
import type { Slide } from '@/types/show';

/** Toasts that bring a removed slide back while it still can be. */
export function useRemovedSlides(slides: Slide[], revision: number) {
    const te = useTranslations('showEditor');

    const { toasts, push, dismiss } = useToasts();

    const latest = useRef(slides);

    const undoIds = useRef(new Set<string>());

    useEffect(() => {
        latest.current = slides;
    });

    // A save or reset rebases the draft: the server may already have deleted the removed image, so pending undos expire.
    useEffect(() => {
        undoIds.current.forEach(dismiss);
        undoIds.current.clear();
    }, [revision, dismiss]);

    const offerUndo = useCallback(
        (id: string, restore: () => void) => {
            const toastId = `removed:${id}`;

            undoIds.current.add(toastId);
            push({
                id: toastId,
                text: te('workspace.removed'),
                action: {
                    label: te('workspace.undo'),
                    onClick: () => {
                        undoIds.current.delete(toastId);

                        const now = latest.current;

                        if (
                            !now.some((s) => s.id === id) &&
                            now.length < MAX_SLIDES_PER_DECK
                        )
                            restore();
                    },
                },
            });
        },
        [push, te]
    );

    return { toasts, dismiss, offerUndo };
}
