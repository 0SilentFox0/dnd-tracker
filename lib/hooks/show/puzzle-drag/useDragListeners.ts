'use client';

import { useEffect } from 'react';

const NON_PASSIVE: AddEventListenerOptions = { passive: false };

const stopScroll = (e: TouchEvent) => {
    if (e.cancelable) e.preventDefault();
};

/** While a piece is in the hand the whole window moves, turns and drops it. */
export function useDragListeners(
    active: boolean,
    move: (e: PointerEvent) => void,
    drop: (e: PointerEvent) => void,
    rotate: (delta: number) => void
) {
    useEffect(() => {
        if (!active) return;

        const onKey = (e: KeyboardEvent) => {
            if (e.code === 'KeyQ') rotate(-45);

            if (e.code === 'KeyE') rotate(45);
        };

        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            rotate(e.deltaY > 0 ? 45 : -45);
        };

        window.addEventListener('wheel', onWheel, NON_PASSIVE);
        window.addEventListener('touchmove', stopScroll, NON_PASSIVE);
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', drop);
        window.addEventListener('pointercancel', drop);
        window.addEventListener('keydown', onKey);

        return () => {
            window.removeEventListener('wheel', onWheel, NON_PASSIVE);
            window.removeEventListener('touchmove', stopScroll, NON_PASSIVE);
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', drop);
            window.removeEventListener('pointercancel', drop);
            window.removeEventListener('keydown', onKey);
        };
    }, [active, move, drop, rotate]);
}
