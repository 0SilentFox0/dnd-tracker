'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import type { useDeckEditor } from './useDeckEditor';

import { MAX_SLIDES_PER_DECK } from '@/lib/constants/show';
import { useToasts } from '@/lib/hooks/common';
import { clamp } from '@/lib/utils/common/clamp';
import type { Slide } from '@/types/show';

export function useDeckWorkspace(editor: ReturnType<typeof useDeckEditor>) {
    const te = useTranslations('showEditor');

    const { draft, dispatch, revision } = editor;

    const { slides } = draft;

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

    const [chosen, setChosen] = useState<string | null>(null);

    const seen = useRef({
        ids: new Set(slides.map((s) => s.id)),
        revision,
    });

    // New ids without a revision bump are local additions; a remote reset or save must not steal the selection.
    useEffect(() => {
        const prev = seen.current;

        if (prev.revision === revision) {
            const added = slides.filter((s) => !prev.ids.has(s.id));

            if (added.length) setChosen(added[added.length - 1].id);
        }

        seen.current = { ids: new Set(slides.map((s) => s.id)), revision };
    }, [slides, revision]);

    const [lastIndex, setLastIndex] = useState(0);

    const found = slides.findIndex((s) => s.id === chosen);

    const index =
        found !== -1
            ? found
            : slides.length
              ? clamp(lastIndex, 0, slides.length - 1)
              : -1;

    if (found !== -1 && found !== lastIndex) setLastIndex(found);

    const selected: Slide | null = index === -1 ? null : slides[index];

    const selectedId = selected?.id ?? null;

    const select = useCallback((id: string) => setChosen(id), []);

    const step = useCallback(
        (dir: -1 | 1) => {
            const next = slides[clamp(index + dir, 0, slides.length - 1)];

            if (next) setChosen(next.id);
        },
        [slides, index]
    );

    const removeWithUndo = useCallback(
        (id: string) => {
            const at = slides.findIndex((s) => s.id === id);

            const slide = slides[at];

            if (!slide) return;

            const neighbour = slides[at + 1] ?? slides[at - 1];

            dispatch({ type: 'remove', id });

            if (selectedId === id) {
                setChosen(neighbour?.id ?? null);
                setLastIndex(clamp(at, 0, slides.length - 2));
            }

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
                            now.some((s) => s.id === id) ||
                            now.length >= MAX_SLIDES_PER_DECK
                        )
                            return;

                        dispatch({ type: 'add', slides: [slide] });
                        dispatch({ type: 'moveTo', id, index: at });
                        setChosen(id);
                    },
                },
            });
        },
        [slides, selectedId, dispatch, push, te]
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
