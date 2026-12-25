'use client';

import { type RefObject, useCallback } from 'react';

import type { useCameraFlight } from '@/lib/hooks/battle/camera/useCameraFlight';
import { usePanPinch } from '@/lib/hooks/common';
import { type Frame, panBy, zoomAround } from '@/lib/utils/battle/camera';
import { wheelFactor, wheelSwipe } from '@/lib/utils/common/camera';

export interface CameraGesturesOptions {
    enabled: boolean;
    gesturesOn: boolean;
    panLocked: boolean;
    wheelScrolls: boolean;
    containerRef: RefObject<HTMLDivElement | null>;
    frameRef: RefObject<Frame | null>;
    flight: Pick<
        ReturnType<typeof useCameraFlight>,
        'cameraRef' | 'cancelAnimation' | 'updateCamera'
    >;
    markMoved(): void;
}

/** Drag, pinch and wheel: each stops a running flight and marks the camera as moved by the user. */
export function useCameraGestures({
    enabled,
    gesturesOn,
    panLocked,
    wheelScrolls,
    containerRef,
    frameRef,
    flight: { cameraRef, cancelAnimation, updateCamera },
    markMoved,
}: CameraGesturesOptions) {
    const onPan = useCallback(
        (dx: number, dy: number) => {
            const activeFrame = frameRef.current;

            if (!activeFrame) return;

            cancelAnimation();
            updateCamera(panBy(cameraRef.current, dx, dy, activeFrame));
            markMoved();
        },
        [cameraRef, cancelAnimation, frameRef, markMoved, updateCamera]
    );

    const onPinch = useCallback(
        (step: {
            factor: number;
            mx: number;
            my: number;
            dmx: number;
            dmy: number;
        }) => {
            const activeFrame = frameRef.current;

            if (!activeFrame) return;

            cancelAnimation();

            const zoomed = zoomAround(
                cameraRef.current,
                step.factor,
                { x: step.mx, y: step.my },
                activeFrame
            );

            updateCamera(panBy(zoomed, step.dmx, step.dmy, activeFrame));
            markMoved();
        },
        [cameraRef, cancelAnimation, frameRef, markMoved, updateCamera]
    );

    const onWheel = useCallback(
        (e: WheelEvent, rect: DOMRect) => {
            const activeFrame = frameRef.current;

            if (!enabled || !activeFrame) return;

            if (
                wheelScrolls &&
                cameraRef.current.zoom === 1 &&
                !e.ctrlKey &&
                !e.metaKey
            )
                return;

            e.preventDefault();
            cancelAnimation();

            const swipe = wheelSwipe(e);

            updateCamera(
                swipe
                    ? panBy(cameraRef.current, swipe.x, swipe.y, activeFrame)
                    : zoomAround(
                          cameraRef.current,
                          wheelFactor(e),
                          { x: e.clientX - rect.left, y: e.clientY - rect.top },
                          activeFrame
                      )
            );
            markMoved();
        },
        [
            cameraRef,
            cancelAnimation,
            enabled,
            frameRef,
            markMoved,
            updateCamera,
            wheelScrolls,
        ]
    );

    return usePanPinch({
        enabled: enabled && gesturesOn,
        panLocked,
        containerRef,
        onPan: (dx, dy) => onPan(dx, dy),
        onPinch: (step) => onPinch(step),
        onWheel,
    });
}
