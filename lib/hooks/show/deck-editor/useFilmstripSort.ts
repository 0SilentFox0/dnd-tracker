'use client';

import { type Dispatch, useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import {
    type Announcements,
    type DragEndEvent,
    KeyboardSensor,
    PointerSensor,
    TouchSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';

import { useReducedMotion } from '@/lib/hooks/common';
import type { DeckDraftAction } from '@/lib/utils/show/deck-draft';
import type { Slide } from '@/types/media/show';

export function useFilmstripSort({
    slides,
    dispatch,
    select,
}: {
    slides: Slide[];
    dispatch: Dispatch<DeckDraftAction>;
    select(id: string): void;
}) {
    const te = useTranslations('showEditor');

    const reducedMotion = useReducedMotion();

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
        useSensor(TouchSensor, {
            activationConstraint: { delay: 200, tolerance: 5 },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
            keyboardCodes: {
                start: ['Space'],
                cancel: ['Escape'],
                end: ['Space', 'Enter', 'Tab'],
            },
        })
    );

    const ids = useMemo(() => slides.map((s) => s.id), [slides]);

    const onDragEnd = useCallback(
        ({ active, over }: DragEndEvent) => {
            if (!over || active.id === over.id) return;

            const index = ids.indexOf(String(over.id));

            if (index < 0) return;

            dispatch({ type: 'moveTo', id: String(active.id), index });
            select(String(active.id));
        },
        [ids, dispatch, select]
    );

    const accessibility = useMemo(() => {
        const params = (id: string | number) => ({
            index: ids.indexOf(String(id)) + 1,
            count: ids.length,
        });

        const announcements: Announcements = {
            onDragStart: ({ active }) =>
                te('workspace.sort.pickedUp', params(active.id)),
            onDragOver: ({ active, over }) =>
                over
                    ? te('workspace.sort.moved', params(over.id))
                    : te('workspace.sort.pickedUp', params(active.id)),
            onDragEnd: ({ active, over }) =>
                te('workspace.sort.dropped', params(over?.id ?? active.id)),
            onDragCancel: ({ active }) =>
                te('workspace.sort.cancelled', params(active.id)),
        };

        return {
            announcements,
            screenReaderInstructions: {
                draggable: te('workspace.sort.instructions'),
            },
        };
    }, [ids, te]);

    return { sensors, ids, onDragEnd, accessibility, reducedMotion };
}
