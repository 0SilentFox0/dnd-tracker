'use client';

import { useEscape } from '@/lib/hooks/common';
import { isTyping } from '@/lib/utils/common/is-typing';
import { escapeStep } from '@/lib/utils/world/escape-step';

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
    // capture phase + preventDefault so useMapDrawing skips presses consumed here
    useEscape(
        true,
        (e) => {
            if (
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
        },
        { capture: true, preventDefault: false }
    );
}
