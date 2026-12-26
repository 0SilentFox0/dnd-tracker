'use client';

import { useCallback } from 'react';

import type { ParticipantSide } from '@/lib/constants/battle';
import { START_ZONES_MAX } from '@/lib/constants/battle/map-limits';
import type {
    BattleMapConfig,
    GridPoint,
    StartRect,
} from '@/types/battle/grid';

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

    return { fromCells };
}
