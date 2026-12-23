import { type RefObject, useCallback, useMemo } from 'react';

import { type ModeTools, useMapCamera } from '@/lib/hooks/battle';
import {
    cellPointPx,
    followTarget,
    type Frame,
    participantsCenterPx,
} from '@/lib/utils/battle/camera';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapView, GridKind } from '@/types/battle-grid';

const ZOOM_STEP = 1.2;

interface Params {
    frame: Frame | null;
    cameraMode: boolean;
    scrolls: boolean;
    drawing: boolean;
    modeTools: ModeTools | null;
    containerRef: RefObject<HTMLDivElement | null>;
    view?: BattleMapView;
    participants: BattleParticipant[];
    win: { x: number; y: number; cols: number; rows: number };
    pxPerUnit: number;
    grid: GridKind;
    phone: boolean;
    rotated: boolean;
    locked?: boolean;
}

export function useBattleMapCamera({
    frame,
    cameraMode,
    scrolls,
    drawing,
    modeTools,
    containerRef,
    view,
    participants,
    win,
    pxPerUnit,
    grid,
    phone,
    rotated,
    locked = false,
}: Params) {
    const currentId = view?.currentId ?? null;

    const selfId = view?.camera?.selfId ?? null;

    const cameraTarget = useMemo(
        () => followTarget(currentId, participants, grid),
        [currentId, participants, grid]
    );

    const selfTarget = useMemo(
        () => followTarget(selfId, participants, grid),
        [selfId, participants, grid]
    );

    const followed = locked ? (selfTarget ?? cameraTarget) : cameraTarget;

    // stable between camera frames, otherwise `recenter` changes on every one of them
    const { target, self } = useMemo(() => {
        const centre = (t: typeof followed) =>
            cameraMode && t
                ? {
                      point: cellPointPx(
                          t.anchor,
                          t.size,
                          win,
                          pxPerUnit,
                          rotated,
                          grid
                      ),
                  }
                : null;

        return { target: centre(followed), self: centre(selfTarget) };
    }, [cameraMode, followed, selfTarget, win, pxPerUnit, rotated, grid]);

    const overview = useMemo(() => {
        if (phone) return null;

        const point = participantsCenterPx(
            participants,
            win,
            pxPerUnit,
            rotated,
            grid
        );

        return point && { point };
    }, [phone, participants, win, pxPerUnit, rotated, grid]);

    const camera = useMapCamera({
        enabled: true,
        modeKey: cameraMode,
        frame,
        containerRef,
        panLocked: locked || drawing || !!modeTools?.panLocked,
        gestures: !locked,
        wheelScrolls: !cameraMode && scrolls,
        follow: {
            currentId,
            target,
            self,
            enabled: cameraMode && (locked || (view?.camera?.follow ?? false)),
            overview,
        },
    });

    const { zoomBy } = camera;

    const zoomIn = useCallback(() => zoomBy(ZOOM_STEP), [zoomBy]);

    const zoomOut = useCallback(() => zoomBy(1 / ZOOM_STEP), [zoomBy]);

    return { camera, zoomIn, zoomOut, cameraTarget, selfTarget };
}
