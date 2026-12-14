'use client';

import { useCallback, useState } from 'react';

import type { ParticipantSide } from '@/lib/constants/battle';
import { START_ZONES_MAX } from '@/lib/constants/map-limits';
import type { BattleMapConfig, GridPoint, StartRect } from '@/types/battle-grid';

type Zones = NonNullable<BattleMapConfig['startZones']>;

export function normalizeRect(
    a: GridPoint,
    b: GridPoint,
    bounds?: { cols: number; rows: number }
): StartRect {
    const clampX = (v: number) =>
        Math.max(0, bounds ? Math.min(bounds.cols - 1, v) : v);

    const clampY = (v: number) =>
        Math.max(0, bounds ? Math.min(bounds.rows - 1, v) : v);

    const x1 = clampX(Math.min(a.x, b.x));

    const y1 = clampY(Math.min(a.y, b.y));

    const x2 = clampX(Math.max(a.x, b.x));

    const y2 = clampY(Math.max(a.y, b.y));

    return { x: x1, y: y1, w: x2 - x1 + 1, h: y2 - y1 + 1 };
}

const contains = (r: StartRect, p: GridPoint) =>
    p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

export function useStartZoneDraw({
    side,
    zones,
    setZones,
    bounds,
}: {
    side: ParticipantSide;
    zones: Zones;
    setZones: (zones: Zones) => void;
    bounds?: { cols: number; rows: number };
}) {
    const [anchor, setAnchor] = useState<GridPoint | null>(null);

    const [current, setCurrent] = useState<GridPoint | null>(null);

    const start = useCallback((p: GridPoint) => {
        setAnchor(p);
        setCurrent(p);
    }, []);

    const over = useCallback(
        (p: GridPoint) => setCurrent((c) => (anchor && c ? p : c)),
        [anchor]
    );

    const draft = anchor && current ? normalizeRect(anchor, current, bounds) : null;

    const end = useCallback(() => {
        if (draft && zones[side].length < START_ZONES_MAX)
            setZones({ ...zones, [side]: [...zones[side], draft] });

        setAnchor(null);
        setCurrent(null);
    }, [draft, zones, side, setZones]);

    const cancel = useCallback(() => {
        setAnchor(null);
        setCurrent(null);
    }, []);

    const fromCells = useCallback(
        (cells: GridPoint[]): boolean => {
            if (cells.length === 0) return true;

            if (zones[side].length >= START_ZONES_MAX) return false;

            const xs = cells.map((c) => c.x);

            const ys = cells.map((c) => c.y);

            const rect = normalizeRect(
                { x: Math.min(...xs), y: Math.min(...ys) },
                { x: Math.max(...xs), y: Math.max(...ys) },
                bounds
            );

            setZones({ ...zones, [side]: [...zones[side], rect] });

            return true;
        },
        [zones, side, setZones, bounds]
    );

    const removeAt = useCallback(
        (p: GridPoint) => {
            const rects = zones[side];

            const at = rects.findLastIndex((r) => contains(r, p));

            if (at < 0) return;

            setZones({ ...zones, [side]: rects.filter((_, i) => i !== at) });
        },
        [zones, side, setZones]
    );

    return {
        drawing: anchor !== null,
        start,
        over,
        end,
        cancel,
        fromCells,
        draft,
        removeAt,
    };
}
