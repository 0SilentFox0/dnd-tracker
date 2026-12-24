'use client';

import { type RefObject, useCallback } from 'react';

import type { useMapCamera } from './useMapCamera';
import { useRevealListener } from './useTokenAnchor';

import { cellPointPx, followTarget } from '@/lib/utils/battle/camera';
import type { BattleParticipant } from '@/types/battle';
import type { GridKind } from '@/types/battle-grid';

interface Params {
    outerRef: RefObject<HTMLElement | null>;
    containerRef: RefObject<HTMLElement | null>;
    participants: BattleParticipant[];
    /** null: the map scrolls natively instead of flying the camera */
    focusPoint: ReturnType<typeof useMapCamera>['focusPoint'] | null;
    projection: {
        win: { x: number; y: number; cols: number; rows: number };
        pxPerUnit: number;
        rotated: boolean;
        grid: GridKind;
    };
}

/** Brings the token named by `revealToken` into view: a camera flight, or a scroll of the wrapper. */
export function useMapReveal({
    outerRef,
    containerRef,
    participants,
    focusPoint,
    projection: { win, pxPerUnit, rotated, grid },
}: Params) {
    const reveal = useCallback(
        (id: string) => {
            if (focusPoint) {
                const t = followTarget(id, participants, grid);

                if (t)
                    focusPoint(
                        cellPointPx(
                            t.anchor,
                            t.size,
                            win,
                            pxPerUnit,
                            rotated,
                            grid
                        ),
                        { animate: true }
                    );

                return;
            }

            const outer = outerRef.current;

            const token = containerRef.current?.querySelector(
                `[data-fx-participant="${id}"][data-fx-anchor="map"]`
            );

            if (!outer || !token) return;

            const t = token.getBoundingClientRect();

            const o = outer.getBoundingClientRect();

            outer.scrollBy({
                left: t.left + t.width / 2 - (o.left + o.width / 2),
                top: t.top + t.height / 2 - (o.top + o.height / 2),
                behavior: 'smooth',
            });
        },
        [
            participants,
            focusPoint,
            win,
            pxPerUnit,
            outerRef,
            containerRef,
            rotated,
            grid,
        ]
    );

    useRevealListener(reveal);
}
