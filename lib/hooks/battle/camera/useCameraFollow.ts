'use client';

import { type RefObject, useEffect, useRef } from 'react';

import type { useCameraFlight } from '@/lib/hooks/battle/camera/useCameraFlight';
import type { CameraTarget } from '@/lib/hooks/battle/camera/useMapCamera';
import {
    centerOn,
    focusZoomOf,
    type Frame,
    homeCamera,
    inComfort,
    keepCentre,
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
    const { self, target, overview, calm } = follow;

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
            const initial = homeCamera(
                { self, target, overview, calm },
                frame
            );

            initialized.current = true;
            animationRef.current = requestAnimationFrame(() => {
                animationRef.current = null;
                updateCamera(initial);
            });

            return;
        }

        if (previous && previous !== frame) {
            cancelAnimation();

            const resized = keepCentre(cameraRef.current, previous, frame);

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
        self,
        target,
        overview,
        calm,
        updateCamera,
        cancelAnimation,
    ]);

    useEffect(() => {
        if (!enabled || !initialized.current) return;

        const switchedOn = follow.enabled && !wasFollowing.current;

        wasFollowing.current = follow.enabled;

        if (previousTurn.current === follow.currentId && !switchedOn) return;

        previousTurn.current = follow.currentId;
        previousTarget.current = target?.point ?? null;

        if (!follow.enabled || !target || !frame) return;

        const { point } = target;

        const { zoom } = cameraRef.current;

        if (!calm) fly(centerOn(point, Math.max(zoom, focusZoomOf(frame)), frame));
        else if (!inComfort(cameraRef.current, point, frame)) fly(centerOn(point, zoom, frame));
    }, [
        cameraRef,
        enabled,
        follow.currentId,
        follow.enabled,
        calm,
        target,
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
