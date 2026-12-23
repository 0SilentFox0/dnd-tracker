'use client';

import { useCallback, useEffect, useRef } from 'react';

import {
    LONG_PRESS_MS,
    type Origin,
    SCROLL_SLOP_PX,
} from './drag-state';

/** Touch on the tray: a long press or a mostly vertical move picks the piece; a horizontal move is the strip scrolling. */
export function useTrayPress() {
    const cancel = useRef<(() => void) | null>(null);

    useEffect(() => () => cancel.current?.(), []);

    const watch = useCallback((at: Origin, pick: (from: Origin) => void) => {
        const finish = () => {
            clearTimeout(timer);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onEnd);
            window.removeEventListener('pointercancel', onEnd);
            cancel.current = null;
        };

        const timer = setTimeout(() => {
            finish();
            pick(at);
        }, LONG_PRESS_MS);

        const onMove = ({ pointerId, clientX, clientY }: PointerEvent) => {
            if (pointerId !== at.pointerId) return;

            const dx = Math.abs(clientX - at.clientX);

            const dy = Math.abs(clientY - at.clientY);

            if (dy > SCROLL_SLOP_PX && dy > dx) {
                finish();
                pick({ pointerId, clientX, clientY });
            } else if (dx > SCROLL_SLOP_PX) finish();
        };

        const onEnd = (ev: PointerEvent) => {
            if (ev.pointerId === at.pointerId) finish();
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onEnd);
        window.addEventListener('pointercancel', onEnd);
        cancel.current = finish;
    }, []);

    const isPending = useCallback(() => !!cancel.current, []);

    return { watch, isPending };
}
