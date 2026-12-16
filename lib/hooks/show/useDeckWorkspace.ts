'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';

import type { useDeckEditor } from './useDeckEditor';

import { useToasts } from '@/lib/hooks/common';
import { clamp } from '@/lib/utils/common/clamp';
import type { Slide } from '@/types/show';

export function useDeckWorkspace(editor: ReturnType<typeof useDeckEditor>) {
    const t = useTranslations('show');

    const { draft, dispatch } = editor;

    const { slides } = draft;

    const { toasts, push, dismiss } = useToasts();

    const [chosen, setChosen] = useState<string | null>(null);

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

            push({
                id: `removed:${id}`,
                text: t('workspace.removed'),
                action: {
                    label: t('workspace.undo'),
                    onClick: () => {
                        dispatch({ type: 'add', slides: [slide] });
                        dispatch({ type: 'moveTo', id, index: at });
                        setChosen(id);
                    },
                },
            });
        },
        [slides, selectedId, dispatch, push, t]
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
