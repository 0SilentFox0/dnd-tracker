import { type PointerEvent, type RefObject, useRef } from 'react';

import { type PinchStep, usePanPinch } from '@/lib/hooks/common';

const nothing = () => undefined;

/**
 * Which pointer draws: one finger, a pen or the mouse. Two fingers move and zoom the view; a hand resting beside a
 * drawing pen is ignored.
 */
export function useTerrainPointers(canvasRef: RefObject<HTMLCanvasElement | null>, onPinch: (step: PinchStep, rect: DOMRect) => void) {
    const { bind } = usePanPinch<HTMLCanvasElement>({ panLocked: true, containerRef: canvasRef, onPan: nothing, onPinch, onWheel: nothing });

    const touches = useRef(new Set<number>());

    const drawer = useRef<{ id: number; touch: boolean } | null>(null);

    return {
        /** `cancel`: the stroke under way was not meant; `draw`: this pointer presses on the canvas. */
        down(e: PointerEvent<HTMLCanvasElement>): { draw: boolean; cancel: boolean } {
            const touch = e.pointerType === 'touch';

            const held = drawer.current;

            if (touch) {
                if (held && !held.touch) return { draw: false, cancel: false };

                touches.current.add(e.pointerId);
                bind.onPointerDown(e);

                if (touches.current.size > 1) {
                    drawer.current = null;

                    return { draw: false, cancel: !!held };
                }
            }

            drawer.current = { id: e.pointerId, touch };

            return { draw: true, cancel: !touch && !!held?.touch };
        },
        /** Whether the move belongs to the tool: the drawing pointer, or a hovering mouse or pen. */
        move(e: PointerEvent<HTMLCanvasElement>): boolean {
            if (touches.current.has(e.pointerId)) bind.onPointerMove(e);

            const held = drawer.current;

            return held ? held.id === e.pointerId : e.pointerType !== 'touch';
        },
        up(e: PointerEvent<HTMLCanvasElement>): boolean {
            if (touches.current.delete(e.pointerId)) bind.onPointerUp(e);

            const held = drawer.current;

            if (held?.id !== e.pointerId) return !held && e.pointerType !== 'touch';

            drawer.current = null;

            return true;
        },
    };
}
