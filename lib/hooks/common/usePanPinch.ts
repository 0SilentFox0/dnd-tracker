'use client';

import {
    type PointerEvent,
    type RefObject,
    useCallback,
    useEffect,
    useEffectEvent,
    useRef,
} from 'react';

export const DRAG_THRESHOLD = 4;

export interface PinchStep {
    factor: number;
    mx: number;
    my: number;
    dmx: number;
    dmy: number;
}

export interface PointerBind {
    onPointerDown: (e: PointerEvent<Element>) => void;
    onPointerMove: (e: PointerEvent<Element>) => void;
    onPointerUp: (e: PointerEvent<Element>) => void;
    onPointerCancel: (e: PointerEvent<Element>) => void;
}

interface Options<T extends Element & GlobalEventHandlers> {
    panLocked: boolean;
    enabled?: boolean;
    /** drop a mouse pointer whose button was released outside the element (the up event never arrived) */
    releaseIdleMouse?: boolean;
    /** after a pinch, keep panning with the finger that stays down */
    resumePanAfterPinch?: boolean;
    containerRef?: RefObject<T | null>;
    onPan(dx: number, dy: number, rect: DOMRect): void;
    onPinch(step: PinchStep, rect: DOMRect): void;
    onWheel(e: globalThis.WheelEvent, rect: DOMRect): void;
}

export function usePanPinch<
    T extends Element & GlobalEventHandlers = HTMLDivElement,
>({
    panLocked,
    enabled = true,
    releaseIdleMouse = false,
    resumePanAfterPinch = false,
    containerRef: suppliedRef,
    onPan: onPanOption,
    onPinch: onPinchOption,
    onWheel: onWheelOption,
}: Options<T>) {
    const ownRef = useRef<T>(null);

    const containerRef = suppliedRef ?? ownRef;

    const pointers = useRef(new Map<number, { x: number; y: number }>());

    const drag = useRef<{
        startX: number;
        startY: number;
        active: boolean;
    } | null>(null);

    const pinch = useRef<{ dist: number; mx: number; my: number } | null>(null);

    const dragged = useRef(false);

    const state = useRef({ enabled, locked: panLocked });

    const callbacks = useRef({ onPan: onPanOption, onPinch: onPinchOption });

    useEffect(() => {
        state.current = { enabled, locked: panLocked };
        callbacks.current = { onPan: onPanOption, onPinch: onPinchOption };
    }, [enabled, panLocked, onPanOption, onPinchOption]);

    const onWheel = useEffectEvent(onWheelOption);

    const wheelEnabled = useEffectEvent(() => enabled);

    useEffect(() => {
        const el = containerRef.current;

        if (!el) return;

        const listener = (e: globalThis.WheelEvent) => {
            if (wheelEnabled()) onWheel(e, el.getBoundingClientRect());
        };

        el.addEventListener('wheel', listener, { passive: false });

        return () => el.removeEventListener('wheel', listener);
    }, [containerRef]);

    const onPointerDown = useCallback((e: PointerEvent<Element>) => {
        if (!state.current.enabled) return;

        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        dragged.current = false;
        drag.current =
            pointers.current.size === 1
                ? { startX: e.clientX, startY: e.clientY, active: false }
                : null;
        pinch.current = null;
    }, []);

    const onPointerUp = useCallback(
        (e: PointerEvent<Element>) => {
            const pinched = pinch.current !== null;

            pointers.current.delete(e.pointerId);
            pinch.current = null;
            drag.current = null;

            if (resumePanAfterPinch && pinched && pointers.current.size === 1) {
                const [[id, rest]] = [...pointers.current];

                drag.current = { startX: rest.x, startY: rest.y, active: true };
                e.currentTarget.setPointerCapture?.(id);
            }
        },
        [resumePanAfterPinch]
    );

    const onPointerMove = useCallback(
        (e: PointerEvent<Element>) => {
            if (!state.current.enabled) return;

            const prev = pointers.current.get(e.pointerId);

            if (!prev) return;

            if (
                releaseIdleMouse &&
                e.pointerType === 'mouse' &&
                e.buttons === 0
            ) {
                onPointerUp(e);

                return;
            }

            const next = { x: e.clientX, y: e.clientY };

            pointers.current.set(e.pointerId, next);

            const rect = e.currentTarget.getBoundingClientRect();

            if (pointers.current.size === 2) {
                const [a, b] = [...pointers.current.values()];

                const dist = Math.hypot(a.x - b.x, a.y - b.y);

                const mx = (a.x + b.x) / 2 - rect.left;

                const my = (a.y + b.y) / 2 - rect.top;

                const last = pinch.current;

                pinch.current = { dist, mx, my };
                dragged.current = true;

                if (last && last.dist > 0) {
                    callbacks.current.onPinch(
                        {
                            factor: dist / last.dist,
                            mx,
                            my,
                            dmx: mx - last.mx,
                            dmy: my - last.my,
                        },
                        rect
                    );
                }

                return;
            }

            const d = drag.current;

            if (!d || state.current.locked) return;

            if (
                !d.active &&
                Math.hypot(e.clientX - d.startX, e.clientY - d.startY) >
                    DRAG_THRESHOLD
            ) {
                d.active = true;
                dragged.current = true;
                e.currentTarget.setPointerCapture?.(e.pointerId);
            }

            if (d.active)
                callbacks.current.onPan(next.x - prev.x, next.y - prev.y, rect);
        },
        [releaseIdleMouse, onPointerUp]
    );

    const wasDragged = useCallback(() => dragged.current, []);

    const consumeDrag = useCallback(() => {
        const was = dragged.current;

        dragged.current = false;

        return was;
    }, []);

    return {
        containerRef,
        wasDragged,
        consumeDrag,
        bind: {
            onPointerDown,
            onPointerMove,
            onPointerUp,
            onPointerCancel: onPointerUp,
        },
    };
}
