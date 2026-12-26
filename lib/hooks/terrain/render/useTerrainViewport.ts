'use client';

import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { useCanvasView } from './useCanvasView';
import { useSpaceHeld } from './useSpaceHeld';

import type { PinchStep } from '@/lib/hooks/common';
import type { TerrainPoint } from '@/lib/hooks/terrain/editor/types';
import type { TerrainView } from '@/lib/utils/canvas/terrain/renderer-types';
import { wheelDeltaPx, wheelSwipe } from '@/lib/utils/common/geometry/camera';
import type { Size } from '@/lib/utils/terrain/viewport';

const WHEEL_DIVISOR = 500;

const BUTTON_MIDDLE = 1;

interface PointerLike {
    button: number;
    clientX: number;
    clientY: number;
}

interface WheelLike {
    clientX: number;
    clientY: number;
    deltaX?: number;
    deltaY: number;
    ctrlKey?: boolean;
    deltaMode: number;
    preventDefault(): void;
}

interface Args {
    canvasRef: RefObject<HTMLCanvasElement | null>;
    scene: Size;
    onChange(v: TerrainView): void;
    strokeActive(): boolean;
}

export interface TerrainViewport {
    view: TerrainView;
    cssScale: number;
    fit(): void;
    actual(): void;
    zoomBy(factor: number): void;
    /** Two fingers: the view follows their middle and zooms around it. */
    pinch(step: PinchStep, rect: DOMRect): void;
    refresh(): void;
    toScenePoint(e: { clientX: number; clientY: number; altKey?: boolean }): TerrainPoint;
    gestures: {
        onWheel(e: WheelLike): void;
        panStart(e: PointerLike): boolean;
        panMove(e: PointerLike): boolean;
        panEnd(e: PointerLike): boolean;
    };
    spaceHeld: boolean;
}

export function useTerrainViewport({
    canvasRef: canvasRefArg,
    scene,
    onChange,
    strokeActive,
}: Args): TerrainViewport {
    const [canvasRef] = useState(() => canvasRefArg);

    const { view, cssScale, refresh, fit, zoomBy, toActual, panBy, scenePoint } = useCanvasView({
        canvasRef,
        scene,
        onChange,
    });

    const panning = useRef<{ x: number; y: number } | null>(null);

    const strokeRef = useRef(strokeActive);

    const onWheel = (e: WheelLike) => {
        e.preventDefault();

        // a spread of a DOM event copies none of its fields
        const swipe = wheelSwipe({
            deltaX: e.deltaX ?? 0,
            deltaY: e.deltaY,
            deltaMode: e.deltaMode,
            ctrlKey: !!e.ctrlKey,
        });

        if (swipe) {
            panBy(swipe.x, swipe.y);

            return;
        }

        zoomBy(2 ** (-wheelDeltaPx(e) / WHEEL_DIVISOR), e);
    };

    const onWheelRef = useRef(onWheel);

    useLayoutEffect(() => {
        strokeRef.current = strokeActive;
        onWheelRef.current = onWheel;
    });

    useEffect(() => {
        const canvas = canvasRef.current;

        if (!canvas) return;

        const handler = (e: WheelEvent) => onWheelRef.current(e);

        canvas.addEventListener('wheel', handler, { passive: false });

        return () => canvas.removeEventListener('wheel', handler);
    }, [canvasRef]);

    const space = useSpaceHeld(strokeRef);

    const panStart = (e: PointerLike) => {
        if (strokeRef.current()) return false;

        // the release of the last pan may have been lost outside the window
        panning.current = null;

        if (e.button !== BUTTON_MIDDLE && !(e.button === 0 && space.ref.current)) return false;

        panning.current = { x: e.clientX, y: e.clientY };

        return true;
    };

    const panMove = (e: PointerLike) => {
        const last = panning.current;

        if (!last) return false;

        panning.current = { x: e.clientX, y: e.clientY };
        panBy(e.clientX - last.x, e.clientY - last.y);

        return true;
    };

    const panEnd = () => {
        const was = panning.current !== null;

        panning.current = null;

        return was;
    };

    return {
        view,
        cssScale,
        fit,
        actual: () => zoomBy(toActual()),
        zoomBy: (factor) => zoomBy(factor),
        pinch: ({ factor, mx, my, dmx, dmy }, rect) => {
            panBy(dmx, dmy);

            if (factor > 0) zoomBy(factor, { clientX: rect.left + mx, clientY: rect.top + my });
        },
        refresh,
        toScenePoint: (e) => {
            const point = scenePoint(e);

            return e.altKey ? { ...point, alt: true } : point;
        },
        gestures: { onWheel, panStart, panMove, panEnd },
        spaceHeld: space.held,
    };
}
