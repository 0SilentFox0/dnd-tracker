'use client';

import { type RefObject, useCallback, useRef, useState } from 'react';

import { useCameraFlight } from '@/lib/hooks/battle/camera/useCameraFlight';
import { useCameraFollow } from '@/lib/hooks/battle/camera/useCameraFollow';
import { useCameraGestures } from '@/lib/hooks/battle/camera/useCameraGestures';
import {
    centerOn,
    fitAllCamera,
    focusZoomOf,
    type Frame,
    minimapPointToContent,
    zoomAround,
} from '@/lib/utils/battle/camera';
import { IDENTITY } from '@/lib/utils/common/camera';

export interface CameraTarget {
    point: { x: number; y: number };
}

export interface MapCameraOptions {
    enabled: boolean;
    frame: Frame | null;
    containerRef: RefObject<HTMLDivElement | null>;
    panLocked: boolean;
    modeKey?: unknown;
    /** wheel scrolls the page container until zoomed; zoom needs Ctrl/Cmd */
    wheelScrolls?: boolean;
    /** false disables drag, pinch and wheel zoom */
    gestures?: boolean;
    follow: {
        currentId: string | null;
        target: CameraTarget | null;
        self: CameraTarget | null;
        enabled: boolean;
        /** where the initial camera looks when `calm` is on or there is no turn target */
        overview?: CameraTarget | null;
        /** the content fills the screen by itself: the camera starts with the overview, then moves only to a token out of comfort */
        calm?: boolean;
    };
}

export function useMapCamera({
    enabled,
    frame,
    containerRef,
    panLocked,
    modeKey,
    wheelScrolls = false,
    gestures: gesturesOn = true,
    follow,
}: MapCameraOptions) {
    const [movedTurn, setMovedTurn] = useState<{
        turnId: string | null;
    } | null>(null);

    const userMoved = movedTurn?.turnId === follow.currentId;

    const frameRef = useRef<Frame | null>(null);

    const flight = useCameraFlight(frameRef);

    const { cameraState, cameraRef, cancelAnimation, updateCamera, fly } =
        flight;

    const markMoved = useCallback(() => {
        setMovedTurn((prev) =>
            prev?.turnId === follow.currentId
                ? prev
                : { turnId: follow.currentId }
        );
    }, [follow.currentId]);

    const gestures = useCameraGestures({
        enabled,
        gesturesOn,
        panLocked,
        wheelScrolls,
        containerRef,
        frameRef,
        flight,
        markMoved,
    });

    useCameraFollow({
        enabled,
        modeKey,
        frame,
        frameRef,
        userMoved,
        follow,
        flight,
    });

    const focusPoint = useCallback(
        (
            point: { x: number; y: number },
            options?: { zoom?: number; animate?: boolean }
        ) => {
            if (!frameRef.current) return;

            cancelAnimation();

            const to = centerOn(
                point,
                options?.zoom ?? cameraRef.current.zoom,
                frameRef.current
            );

            if (options?.animate) fly(to);
            else updateCamera(to);
        },
        [cameraRef, cancelAnimation, fly, frameRef, updateCamera]
    );

    const recenter = useCallback(() => {
        const activeFrame = frameRef.current;

        if (!activeFrame) return;

        cancelAnimation();

        const target = follow.calm ? null : (follow.self ?? follow.target);

        updateCamera(
            target
                ? centerOn(
                      target.point,
                      Math.max(
                          cameraRef.current.zoom,
                          focusZoomOf(activeFrame)
                      ),
                      activeFrame
                  )
                : follow.overview
                  ? centerOn(follow.overview.point, 1, activeFrame)
                  : fitAllCamera(activeFrame)
        );
        setMovedTurn(null);
    }, [
        cameraRef,
        cancelAnimation,
        follow.self,
        follow.target,
        follow.overview,
        follow.calm,
        frameRef,
        updateCamera,
    ]);

    const zoomBy = useCallback(
        (factor: number) => {
            const activeFrame = frameRef.current;

            const rect = containerRef.current?.getBoundingClientRect();

            if (!activeFrame || !rect) return;

            cancelAnimation();
            updateCamera(
                zoomAround(
                    cameraRef.current,
                    factor,
                    { x: rect.width / 2, y: rect.height / 2 },
                    activeFrame
                )
            );
            markMoved();
        },
        [
            cameraRef,
            cancelAnimation,
            containerRef,
            frameRef,
            markMoved,
            updateCamera,
        ]
    );

    const flyToMinimap = useCallback(
        (nx: number, ny: number) => {
            const activeFrame = frameRef.current;

            if (!activeFrame) return;

            markMoved();
            fly(
                centerOn(
                    minimapPointToContent(nx, ny, activeFrame),
                    cameraRef.current.zoom,
                    activeFrame
                )
            );
        },
        [cameraRef, fly, frameRef, markMoved]
    );

    return {
        camera: enabled ? cameraState : IDENTITY,
        bind: gestures.bind,
        wasDragged: gestures.wasDragged,
        userMoved,
        focusPoint,
        recenter,
        zoomBy,
        flyToMinimap,
    };
}
