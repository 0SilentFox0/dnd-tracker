import { type PointerEvent, useRef } from 'react';

import { DRAG_THRESHOLD } from './usePanPinch';

/**
 * A press that becomes a drag past the threshold. The click the browser sends after a drag,
 * or after a second finger, is swallowed.
 */
export function usePressDrag() {
    const press = useRef<{
        x: number;
        y: number;
        id: number;
        active: boolean;
    } | null>(null);

    const swallowClick = useRef(false);

    return {
        dragging: () => !!press.current?.active,
        /** True when a second pointer came down: the press is dropped */
        interrupt: (e: PointerEvent) => {
            if (press.current && press.current.id !== e.pointerId) {
                press.current = null;
                swallowClick.current = true;

                return true;
            }

            swallowClick.current = false;

            return false;
        },
        start: (e: PointerEvent) => {
            press.current = {
                x: e.clientX,
                y: e.clientY,
                id: e.pointerId,
                active: false,
            };
            e.currentTarget.setPointerCapture?.(e.pointerId);
        },
        /** True while the pointer drags */
        move: (e: PointerEvent) => {
            const d = press.current;

            if (!d || d.id !== e.pointerId) return false;

            if (
                !d.active &&
                Math.hypot(e.clientX - d.x, e.clientY - d.y) > DRAG_THRESHOLD
            )
                d.active = true;

            return d.active;
        },
        /** Ends the press of this pointer: null when there was none, else whether it had become a drag */
        end: (e: PointerEvent) => {
            const d = press.current;

            if (!d || d.id !== e.pointerId) return null;

            press.current = null;
            e.currentTarget.releasePointerCapture?.(e.pointerId);

            if (d.active) swallowClick.current = true;

            return { dragged: d.active };
        },
        takeSwallowedClick: () => {
            const swallowed = swallowClick.current;

            swallowClick.current = false;

            return swallowed;
        },
    };
}
