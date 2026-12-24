'use client';

import { type RefObject, useEffect, useRef } from 'react';

/** Keeps the current chip of the queue in the middle; the first time without an animation */
export function useScrollToCurrentChip(
    track: RefObject<HTMLElement | null>,
    currentKey: string | null,
    { vertical, instant }: { vertical: boolean; instant: boolean }
) {
    const placed = useRef(false);

    useEffect(() => {
        if (!currentKey) return;

        const first = !placed.current;

        placed.current = true;

        track.current?.querySelector('[data-current]')?.scrollIntoView?.({
            inline: vertical ? 'nearest' : 'center',
            block: vertical ? 'center' : 'nearest',
            behavior: instant || first ? 'auto' : 'smooth',
        });
    }, [currentKey, instant, vertical, track]);
}
