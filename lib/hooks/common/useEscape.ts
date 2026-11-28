'use client';

import { useEffect } from 'react';

/** Calls `onEscape` on an unhandled Esc while `active`; `capture` wins over bubble-phase handlers. */
export function useEscape(
    active: boolean,
    onEscape: () => void,
    capture = false
) {
    useEffect(() => {
        if (!active) return;

        const onKey = (e: Event) => {
            if ((e as KeyboardEvent).key !== 'Escape' || e.defaultPrevented)
                return;

            e.preventDefault();

            onEscape();
        };

        const target = capture ? window : document;

        target.addEventListener('keydown', onKey, capture);

        return () => target.removeEventListener('keydown', onKey, capture);
    }, [active, onEscape, capture]);
}
