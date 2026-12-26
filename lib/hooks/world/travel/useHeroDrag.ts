'use client';

import { type PointerEvent, useCallback, useRef, useState } from 'react';

import { HERO_DRAG_THRESHOLD_PX } from '@/lib/constants/campaign/world';
import { useEscape, usePointerDrag } from '@/lib/hooks/common';
import { dropIsNoop } from '@/lib/utils/world/pins/hero-drag';
import type { MapPoint } from '@/types/campaign/world';

interface Options {
    toPoint(clientX: number, clientY: number): MapPoint | null;
    groupFor(clusterIds: string[]): string[];
    onDrop(ids: string[], to: MapPoint): void;
    positions: Map<string, { x: number; y: number }>;
}

export interface HeroDragHandlers {
    onPointerDown(e: PointerEvent<HTMLElement>): void;
    onPointerMove(e: PointerEvent<HTMLElement>): void;
    // true when the gesture was a drag (or a cancelled one), so the caller must not treat it as a click
    onPointerUp(e: PointerEvent<HTMLElement>): boolean;
    onPointerCancel(e: PointerEvent<HTMLElement>): void;
}

export interface HeroDragGhost {
    point: MapPoint;
    from: { x: number; y: number };
}

export function useHeroDrag({ toPoint, groupFor, onDrop, positions }: Options) {
    const clusterIds = useRef<string[]>([]);

    const cancelled = useRef(false);

    const consumed = useRef(false);

    const [ghost, setGhost] = useState<HeroDragGhost | null>(null);

    const { handlers, dragging: hasGesture } = usePointerDrag<HTMLElement>({
        threshold: HERO_DRAG_THRESHOLD_PX,
        onStart: (e) => {
            e.stopPropagation();
            cancelled.current = false;
        },
        onMove: (drag, e) => {
            e.stopPropagation();

            if (cancelled.current || !drag.active) return;

            const point = toPoint(e.clientX, e.clientY);

            const from = positions.get(clusterIds.current[0]);

            setGhost(point && from ? { point, from } : null);
        },
        onEnd: (drag, e, aborted) => {
            if (aborted) return;

            if (cancelled.current) {
                consumed.current = true;

                return;
            }

            if (!drag.active) return;

            consumed.current = true;

            const to = toPoint(e.clientX, e.clientY);

            const ids = groupFor(clusterIds.current).filter((id) =>
                positions.has(id)
            );

            if (!to || ids.length === 0) return;

            const points = ids.flatMap((id) => positions.get(id) ?? []);

            if (!dropIsNoop(points, to)) onDrop(ids, to);
        },
    });

    const cancel = useCallback(() => {
        if (hasGesture()) cancelled.current = true;

        setGhost(null);
    }, [hasGesture]);

    const dragging = ghost !== null;

    useEscape(dragging, cancel, { capture: true, skipHandled: false });

    const bind = (ids: string[]): HeroDragHandlers => ({
        onPointerDown: (e) => {
            clusterIds.current = ids;
            handlers.onPointerDown(e);
        },
        onPointerMove: handlers.onPointerMove,
        onPointerUp: (e) => {
            consumed.current = false;
            setGhost(null);
            e.stopPropagation();
            handlers.onPointerUp(e);

            return consumed.current;
        },
        onPointerCancel: (e) => {
            setGhost(null);
            handlers.onPointerCancel(e);
        },
    });

    return { bind, ghost, cancel };
}
