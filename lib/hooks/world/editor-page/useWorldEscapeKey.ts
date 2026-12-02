'use client';

import { useEffect } from 'react';

import { escapeStep } from '@/lib/utils/world/escape-step';
import { isTyping } from '@/lib/utils/world/is-typing';

interface Options {
    state: {
        details: boolean;
        drawing: boolean;
        full: boolean;
        selection: boolean;
    };
    actions: {
        closeDetails: () => void;
        exitFullscreen: () => void;
        clearSelection: () => void;
    };
}

export function useWorldEscapeKey({
    state: { details, drawing, full, selection },
    actions: { closeDetails, exitFullscreen, clearSelection },
}: Options) {
    useEffect(() => {
        // capture phase + preventDefault so useMapDrawing skips presses consumed here
        const onKey = (e: KeyboardEvent) => {
            if (
                e.key !== 'Escape' ||
                e.defaultPrevented ||
                isTyping(e.target) ||
                (e.target instanceof Element &&
                    e.target.closest('[role=dialog]'))
            )
                return;

            const step = escapeStep({ details, drawing, full, selection });

            // drawing Esc belongs to useMapDrawing
            if (step === null || step === 'drawing') return;

            if (step === 'details') closeDetails();
            else if (step === 'fullscreen') exitFullscreen();
            else clearSelection();

            e.preventDefault();

            if (document.activeElement instanceof HTMLElement)
                document.activeElement.blur();
        };

        window.addEventListener('keydown', onKey, true);

        return () => window.removeEventListener('keydown', onKey, true);
    }, [
        details,
        drawing,
        full,
        selection,
        closeDetails,
        exitFullscreen,
        clearSelection,
    ]);
}
