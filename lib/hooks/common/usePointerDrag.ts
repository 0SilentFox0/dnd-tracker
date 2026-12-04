'use client';

import { type PointerEvent, useLayoutEffect, useMemo, useRef } from 'react';

interface XY {
    x: number;
    y: number;
}

export interface PointerDragInfo {
    pointerId: number;
    start: XY;
    current: XY;
    delta: XY;
    /** true from the start when `threshold` is 0, else once the pointer moved farther than `threshold` px */
    active: boolean;
}

export interface PointerDragOptions<E extends Element> {
    /** return false to decline the gesture (no capture, no session) */
    onStart?(e: PointerEvent<E>): boolean | void;
    onMove?(drag: PointerDragInfo, e: PointerEvent<E>): void;
    onEnd?(drag: PointerDragInfo, e: PointerEvent<E>, cancelled: boolean): void;
    threshold?: number;
}

export interface PointerDragHandlers<E extends Element> {
    onPointerDown(e: PointerEvent<E>): void;
    onPointerMove(e: PointerEvent<E>): void;
    onPointerUp(e: PointerEvent<E>): void;
    onPointerCancel(e: PointerEvent<E>): void;
}

export function usePointerDrag<E extends Element = HTMLElement>(
    options: PointerDragOptions<E>
) {
    const latest = useRef(options);

    useLayoutEffect(() => {
        latest.current = options;
    });

    const session = useRef<PointerDragInfo | null>(null);

    const owner = useRef<Element | null>(null);

    return useMemo(() => {
        const track = (e: PointerEvent<E>, drag: PointerDragInfo, activate = true) => {
            drag.current = { x: e.clientX, y: e.clientY };
            drag.delta = {
                x: drag.current.x - drag.start.x,
                y: drag.current.y - drag.start.y,
            };

            if (
                activate &&
                !drag.active &&
                Math.hypot(drag.delta.x, drag.delta.y) >
                    (latest.current.threshold ?? 0)
            )
                drag.active = true;
        };

        const finish = (e: PointerEvent<E>, cancelled: boolean) => {
            const drag = session.current;

            if (!drag || drag.pointerId !== e.pointerId) return;

            session.current = null;
            track(e, drag, false);

            try {
                e.currentTarget.releasePointerCapture?.(e.pointerId);
            } catch {
                // the pointer may already be released
            }

            latest.current.onEnd?.(drag, e, cancelled);
        };

        const handlers: PointerDragHandlers<E> = {
            onPointerDown: (e) => {
                const other = session.current;

                // a session whose up/cancel never arrived (no capture held) must not block new pointers
                if (
                    other &&
                    other.pointerId !== e.pointerId &&
                    owner.current?.hasPointerCapture?.(other.pointerId)
                )
                    return;

                if (latest.current.onStart?.(e) === false) return;

                const start = { x: e.clientX, y: e.clientY };

                session.current = {
                    pointerId: e.pointerId,
                    start,
                    current: start,
                    delta: { x: 0, y: 0 },
                    active: (latest.current.threshold ?? 0) === 0,
                };

                owner.current = e.currentTarget;

                try {
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                } catch {
                    // synthetic pointer events (tours) have no active pointer
                }
            },
            onPointerMove: (e) => {
                const drag = session.current;

                if (!drag || drag.pointerId !== e.pointerId) return;

                track(e, drag);
                latest.current.onMove?.(drag, e);
            },
            onPointerUp: (e) => finish(e, false),
            onPointerCancel: (e) => finish(e, true),
        };

        return {
            handlers,
            dragging: () => session.current !== null,
            cancel: () => {
                session.current = null;
            },
        };
    }, []);
}
