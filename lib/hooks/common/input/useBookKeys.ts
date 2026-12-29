'use client';

import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

import { shortcutBlocked } from '@/lib/hooks/common/input/shortcut-guard';

/** Left and right arrows turn a book; `own` is the book, so that its own dialog does not mute them */
export function useBookKeys(
    turn: { back?: () => void; forward?: () => void },
    own?: RefObject<Element | null>
) {
    const latest = useRef(turn);

    useLayoutEffect(() => {
        latest.current = turn;
    });

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.defaultPrevented || shortcutBlocked(e, own?.current)) return;

            if (e.key === 'ArrowRight') latest.current.forward?.();

            if (e.key === 'ArrowLeft') latest.current.back?.();
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [own]);
}
