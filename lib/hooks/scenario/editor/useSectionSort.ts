'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import {
    type Announcements,
    type DragEndEvent,
    KeyboardSensor,
    MouseSensor,
    TouchSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';

export function useSectionSort(
    ids: string[],
    onMove: (id: string, index: number) => void,
    /** texts for screen readers; another sortable list brings its own */
    namespace:
        | 'scenarioDesk.sections.sort'
        | 'battleInterface.editor.sort' = 'scenarioDesk.sections.sort'
) {
    const t = useTranslations(namespace);

    const sensors = useSensors(
        // not PointerSensor: it takes the touch first, and the browser's pan cancels it
        useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
        useSensor(TouchSensor, {
            activationConstraint: { delay: 200, tolerance: 5 },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
            // Enter stays the link's own activation
            keyboardCodes: {
                start: ['Space'],
                cancel: ['Escape'],
                end: ['Space', 'Enter', 'Tab'],
            },
        })
    );

    const params = (id: string | number) => ({
        index: ids.indexOf(String(id)) + 1,
        count: ids.length,
    });

    const announcements: Announcements = {
        onDragStart: ({ active }) => t('pickedUp', params(active.id)),
        onDragOver: ({ active, over }) =>
            t(over ? 'moved' : 'pickedUp', params(over?.id ?? active.id)),
        onDragEnd: ({ active, over }) =>
            t('dropped', params(over?.id ?? active.id)),
        onDragCancel: ({ active }) => t('cancelled', params(active.id)),
    };

    const accessibility = useMemo(
        () => ({ draggable: t('instructions') }),
        [t]
    );

    return {
        sensors,
        onDragEnd: ({ active, over }: DragEndEvent) => {
            if (!over || active.id === over.id) return;

            const index = ids.indexOf(String(over.id));

            if (index >= 0) onMove(String(active.id), index);
        },
        accessibility: {
            announcements,
            screenReaderInstructions: accessibility,
        },
    };
}
