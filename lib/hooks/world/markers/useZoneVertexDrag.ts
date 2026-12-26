'use client';

import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react';

import { usePointerDrag } from '@/lib/hooks/common';
import { clamp } from '@/lib/utils/common/clamp';
import { closePolygon, nudgeStep } from '@/lib/utils/world/geometry';
import type { MapPoint, Polygon } from '@/types/campaign/world';

const MIN_VERTICES = 3;

const toRing = (pts: MapPoint[]): Polygon | null => closePolygon(pts);

interface ZoneVertexDragInput {
    markerId: string;
    polygon: Polygon;
    pointAt(clientX: number, clientY: number, alt: boolean): MapPoint;
    onPreview(polygon: Polygon | null): void;
    onChange(markerId: string, polygon: Polygon): void;
}

/** Vertices of a zone moved by pointer or keys, inserted and removed */
export function useZoneVertexDrag({
    markerId,
    polygon,
    pointAt,
    onPreview,
    onChange,
}: ZoneVertexDragInput) {
    const open = polygon.slice(0, -1).map(([x, y]): MapPoint => ({ x, y }));

    const [drag, setDrag] = useState<{
        index: number;
        pts: MapPoint[];
        insert: boolean;
    } | null>(null);

    const moved = useRef(false);

    const pending = useRef<MapPoint[] | null>(null);

    const pts = drag?.pts ?? open;

    const begin = (
        e: PointerEvent<HTMLElement>,
        index: number,
        base: MapPoint[],
        insert = false
    ) => {
        e.stopPropagation();
        moved.current = false;
        setDrag({ index, pts: base, insert });
        pointer.onPointerDown(e);
    };

    const move = (e: PointerEvent<HTMLElement>) => {
        if (!drag) return;

        moved.current = true;

        const next = drag.pts.map((p, i) =>
            i === drag.index ? pointAt(e.clientX, e.clientY, e.altKey) : p
        );

        setDrag({ ...drag, pts: next });
        onPreview(toRing(next));
    };

    const end = () => {
        if (!drag) return;

        const ring = toRing(drag.pts);

        setDrag(null);
        onPreview(null);

        if ((moved.current || drag.insert) && ring) onChange(markerId, ring);
    };

    const { handlers: pointer } = usePointerDrag<HTMLElement>({
        onMove: (_, e) => move(e),
        onEnd: end,
    });

    const nudge = (e: KeyboardEvent<HTMLElement>, index: number) => {
        const step = nudgeStep(e.key, e.shiftKey);

        if (!step) return;

        e.preventDefault();
        e.stopPropagation();

        const base = pending.current ?? open;

        const next = base.map((p, i) =>
            i === index
                ? {
                      x: clamp(p.x + step.dx, 0, 1),
                      y: clamp(p.y + step.dy, 0, 1),
                  }
                : p
        );

        pending.current = next;
        setDrag({ index, pts: next, insert: false });
        onPreview(toRing(next));
    };

    const finishKeys = (commit: boolean) => {
        const next = pending.current;

        pending.current = null;
        setDrag(null);
        onPreview(null);

        const ring = next && commit ? toRing(next) : null;

        if (ring) onChange(markerId, ring);
    };

    const remove = (index: number) => {
        if (open.length <= MIN_VERTICES) return;

        const ring = toRing(open.filter((_, i) => i !== index));

        if (ring) onChange(markerId, ring);
    };

    return {
        pts,
        dragging: !!drag,
        pointer,
        begin,
        nudge,
        finishKeys,
        hasPendingKeys: () => !!pending.current,
        remove,
    };
}
