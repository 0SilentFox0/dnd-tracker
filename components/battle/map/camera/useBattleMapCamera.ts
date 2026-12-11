import { type RefObject, useMemo } from 'react';

import { type ModeTools, useMapCamera } from '@/lib/hooks/battle';
import {
    cellPointPx,
    followTarget,
    type Frame,
    participantsCenterPx,
} from '@/lib/utils/battle/camera';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapView, GridKind } from '@/types/battle-grid';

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
    const cameraTarget = followTarget(
        view?.currentId ?? null,
        participants,
        grid
    );

    const selfTarget = followTarget(
        view?.camera?.selfId ?? null,
        participants,
        grid
    );

    const followed = locked ? (selfTarget ?? cameraTarget) : cameraTarget;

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
            currentId: view?.currentId ?? null,
            target:
                cameraMode && followed
                    ? {
                          point: cellPointPx(
                              followed.anchor,
                              followed.size,
                              win,
                              pxPerUnit,
                              rotated,
                              grid
                          ),
                      }
                    : null,
            self:
                cameraMode && selfTarget
                    ? {
                          point: cellPointPx(
                              selfTarget.anchor,
                              selfTarget.size,
                              win,
                              pxPerUnit,
                              rotated,
                              grid
                          ),
                      }
                    : null,
            enabled: cameraMode && (locked || (view?.camera?.follow ?? false)),
            overview,
        },
    });

    return { camera, cameraTarget, selfTarget };
}
