'use client';

import { type RefObject, useEffect, useRef } from 'react';

import type { useCameraFlight } from '@/lib/hooks/battle/camera/useCameraFlight';
import type { CameraTarget } from '@/lib/hooks/battle/camera/useMapCamera';
import {
    centerOn,
    clampCamera,
    fitAllCamera,
    focusZoomOf,
    type Frame,
    inComfort,
    snapCamera,
} from '@/lib/utils/battle/camera';

type Flight = ReturnType<typeof useCameraFlight>;

export interface CameraFollowOptions {
    enabled: boolean;
    /** content scale differs between modes: a change re-initializes the camera */
    modeKey?: unknown;
    frame: Frame | null;
    frameRef: RefObject<Frame | null>;
    userMoved: boolean;
    follow: {
        currentId: string | null;
        target: CameraTarget | null;
        self: CameraTarget | null;
        enabled: boolean;
        overview?: CameraTarget | null;
        calm?: boolean;
    };
    flight: Pick<
        Flight,
        | 'cameraRef'
        | 'animationRef'
        | 'cancelAnimation'
        | 'updateCamera'
        | 'fly'
    >;
}

export function useCameraFollow({
    enabled,
    modeKey,
    frame,
    frameRef,
    userMoved,
    follow,
    flight: { cameraRef, animationRef, cancelAnimation, updateCamera, fly },
}: CameraFollowOptions) {
    const initialized = useRef(false);

    const lastModeKey = useRef(modeKey);

    const previousTurn = useRef(follow.currentId);

    const wasFollowing = useRef(follow.enabled);

    const previousTarget = useRef(follow.target?.point ?? null);

    useEffect(() => {
        if (!enabled || !frame) return;

        let previous = frameRef.current;

        frameRef.current = frame;

        if (lastModeKey.current !== modeKey) {
            lastModeKey.current = modeKey;
            initialized.current = false;
            previous = null;
            cancelAnimation();
        }

        if (!initialized.current) {
            const target = follow.calm
                ? null
                : (follow.self ?? follow.target);

            const initial = target
                ? centerOn(target.point, focusZoomOf(frame), frame)
                : follow.overview
                  ? centerOn(follow.overview.point, 1, frame)
                  : fitAllCamera(frame);

            initialized.current = true;
            animationRef.current = requestAnimationFrame(() => {
                animationRef.current = null;
                updateCamera(initial);
            });

            return;
        }

        if (previous && previous !== frame) {
            cancelAnimation();

            const point = {
                x:
                    (previous.avail.width / 2 - cameraRef.current.x) /
                    cameraRef.current.zoom,
                y:
                    (previous.avail.height / 2 - cameraRef.current.y) /
                    cameraRef.current.zoom,
            };

            const resized = snapCamera(
                clampCamera(
                {
                    zoom: cameraRef.current.zoom,
                    x: frame.avail.width / 2 - point.x * cameraRef.current.zoom,
                    y:
                        frame.avail.height / 2 -
                        point.y * cameraRef.current.zoom,
                },
                frame
                ),
                frame
            );

            animationRef.current = requestAnimationFrame(() => {
                animationRef.current = null;
                updateCamera(resized);
            });
        }
    }, [
        animationRef,
        cameraRef,
        enabled,
        frame,
        frameRef,
        modeKey,
        follow.self,
        follow.target,
        follow.overview,
        follow.calm,
        updateCamera,
        cancelAnimation,
    ]);

    useEffect(() => {
        if (!enabled || !initialized.current) return;

        const switchedOn = follow.enabled && !wasFollowing.current;

        wasFollowing.current = follow.enabled;

        if (previousTurn.current === follow.currentId && !switchedOn) return;

        previousTurn.current = follow.currentId;
        previousTarget.current = follow.target?.point ?? null;

        if (!follow.enabled || !follow.target || !frame) return;

        const { point } = follow.target;

        const { zoom } = cameraRef.current;

        if (!follow.calm) fly(centerOn(point, Math.max(zoom, focusZoomOf(frame)), frame));
        else if (!inComfort(cameraRef.current, point, frame)) fly(centerOn(point, zoom, frame));
    }, [
        cameraRef,
        enabled,
        follow.currentId,
        follow.enabled,
        follow.calm,
        follow.target,
        frame,
        fly,
    ]);

    useEffect(() => {
        const point = follow.target?.point ?? null;

        const previous = previousTarget.current;

        previousTarget.current = point;

        if (
            !enabled ||
            !initialized.current ||
            !follow.enabled ||
            userMoved ||
            !point ||
            !previous ||
            !frame ||
            (point.x === previous.x && point.y === previous.y)
        )
            return;

        if (!inComfort(cameraRef.current, point, frame)) {
            fly(centerOn(point, cameraRef.current.zoom, frame));
        }
    }, [
        cameraRef,
        enabled,
        follow.enabled,
        follow.target?.point,
        frame,
        userMoved,
        fly,
    ]);
}
