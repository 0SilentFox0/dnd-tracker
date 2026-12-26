import { type RefObject, useCallback, useMemo } from 'react';

import type { BattleMapFrame } from '../useBattleMapFrame';

import { type ModeTools, useMapCamera } from '@/lib/hooks/battle';
import {
    atRest,
    cellPointPx,
    followTarget,
    participantsCenterPx,
} from '@/lib/utils/battle/camera';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapView, GridKind } from '@/types/battle/grid';

const ZOOM_STEP = 1.2;

interface Params {
    mapFrame: BattleMapFrame;
    drawing: boolean;
    modeTools: ModeTools | null;
    containerRef: RefObject<HTMLDivElement | null>;
    view?: BattleMapView;
    participants: BattleParticipant[];
    /** see `drawnParticipants` */
    drawn: BattleParticipant[];
    grid: GridKind;
    phone: boolean;
    locked: boolean;
}

export function useBattleMapCamera({
    mapFrame: { frame, cameraMode, cameraPans, scrolls, win, pxPerUnit, renderedFit },
    drawing,
    modeTools,
    containerRef,
    view,
    participants,
    drawn,
    grid,
    phone,
    locked,
}: Params) {
    const { rotated } = renderedFit;

    const currentId = view?.currentId ?? null;

    const selfId = view?.camera?.selfId ?? null;

    const cameraTarget = useMemo(
        () => followTarget(currentId, drawn, grid),
        [currentId, drawn, grid]
    );

    const selfTarget = useMemo(
        () => followTarget(selfId, participants, grid),
        [selfId, participants, grid]
    );

    const followed = locked ? (selfTarget ?? cameraTarget) : cameraTarget;

    // stable between camera frames, otherwise `recenter` changes on every one of them
    const { target, self } = useMemo(() => {
        const centre = (t: typeof followed) =>
            cameraPans && t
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
    }, [cameraPans, followed, selfTarget, win, pxPerUnit, rotated, grid]);

    const overview = useMemo(() => {
        if (phone) return null;

        const point = participantsCenterPx(
            drawn,
            win,
            pxPerUnit,
            rotated,
            grid
        );

        return point && { point };
    }, [phone, drawn, win, pxPerUnit, rotated, grid]);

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
            enabled: cameraPans && (locked || (view?.camera?.follow ?? false)),
            overview,
            calm: !cameraMode,
        },
    });

    const { zoomBy } = camera;

    const zoomIn = useCallback(() => zoomBy(ZOOM_STEP), [zoomBy]);

    const zoomOut = useCallback(() => zoomBy(1 / ZOOM_STEP), [zoomBy]);

    const { zoom, x, y } = camera.camera;

    const offset = useMemo(() => ({ x, y }), [x, y]);

    // a whole map dragged aside is still off centre after the turn that moved it has passed
    const away = zoom > 1 || (!!frame && !atRest(camera.camera, frame));

    return {
        camera,
        zoom,
        offset,
        zoomIn,
        zoomOut,
        canRecenter: cameraMode ? !!selfTarget || !!cameraTarget : away,
        userMoved: cameraMode ? camera.userMoved : away,
    };
}
