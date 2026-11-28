'use client';

import { useEffect, useRef } from 'react';

/** Calls `onEscape` on an unhandled Esc while `active`; `capture` wins over bubble-phase handlers. */
export function useEscape(
    active: boolean,
    onEscape: () => void,
    capture = false
) {
    const handler = useRef(onEscape);

    useEffect(() => {
        handler.current = onEscape;
    });

    useEffect(() => {
        if (!active) return;

        const onKey = (e: Event) => {
            if ((e as KeyboardEvent).key !== 'Escape' || e.defaultPrevented)
                return;

            e.preventDefault();

            handler.current();
        };

        const target = capture ? window : document;

        target.addEventListener('keydown', onKey, capture);

        return () => target.removeEventListener('keydown', onKey, capture);
    }, [active, capture]);
}
