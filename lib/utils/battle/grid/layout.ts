import { footprint } from './geometry';
import {
    HEX_H,
    HEX_R,
    hexCenter,
    hexMapSize,
    hexPointToCell,
    hexPolygon,
} from './hex';
import { footprintSizeOf } from './occupancy';

import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridKind, GridPoint } from '@/types/battle/grid';

export const UNIT = 100;

const R = UNIT / 2;

export const unitOf = (k: number): number => UNIT * k;

export interface CellRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface GridMetrics {
    colStep: number;
    rowStep: number;
    size(map: Pick<BattleMapConfig, 'cols' | 'rows'>): {
        width: number;
        height: number;
    };
    cellRect(p: GridPoint): CellRect;
}

const SQUARE_METRICS: GridMetrics = {
    colStep: UNIT,
    rowStep: UNIT,
    size: (map) => ({ width: map.cols * UNIT, height: map.rows * UNIT }),
    cellRect: (p) => ({
        x: p.x * UNIT,
        y: p.y * UNIT,
        width: UNIT,
        height: UNIT,
    }),
};

const HEX_METRICS: GridMetrics = {
    colStep: 1.5 * HEX_R,
    rowStep: HEX_H,
    size: (map) => hexMapSize(map.cols, map.rows),
    cellRect: (p) => {
        const c = hexCenter(p);

        return {
            x: c.x - HEX_R,
            y: c.y - HEX_H / 2,
            width: 2 * HEX_R,
            height: HEX_H,
        };
    },
};

export const gridMetrics = (grid: GridKind): GridMetrics =>
    grid === 'hex' ? HEX_METRICS : SQUARE_METRICS;

export function mapPixelSize(
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    cellPx: number,
    grid: GridKind = 'square'
): { width: number; height: number } {
    if (grid !== 'hex')
        return { width: map.cols * cellPx, height: map.rows * cellPx };

    const { width, height } = hexMapSize(map.cols, map.rows);

    return { width: (width / UNIT) * cellPx, height: (height / UNIT) * cellPx };
}

export function mapSize(
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    grid: GridKind = 'square'
): {
    width: number;
    height: number;
} {
    return gridMetrics(grid).size(map);
}

export function cellAtUnitPoint(
    p: { x: number; y: number },
    grid: GridKind = 'square'
): GridPoint {
    if (grid === 'hex') return hexPointToCell(p.x, p.y);

    return { x: Math.floor(p.x / UNIT), y: Math.floor(p.y / UNIT) };
}

export function cellCenter(
    p: GridPoint,
    grid: GridKind = 'square'
): { x: number; y: number } {
    if (grid === 'hex') return hexCenter(p);

    return { x: (p.x + 0.5) * UNIT, y: (p.y + 0.5) * UNIT };
}

export function cellPolygon(p: GridPoint, grid: GridKind = 'square'): string {
    if (grid === 'hex') return hexPolygon(p);

    const c = cellCenter(p);

    const corners = [
        [c.x - R, c.y - R],
        [c.x + R, c.y - R],
        [c.x + R, c.y + R],
        [c.x - R, c.y + R],
    ];

    return corners.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

export function tokenBox(
    p: BattleParticipant,
    grid: GridKind = 'square'
): { cx: number; cy: number; size: number } | null {
    const anchor = p.battleData.position;

    if (!anchor) return null;

    const size = footprintSizeOf(p, grid);

    const cells = footprint(anchor, size, grid).map((c) => cellCenter(c, grid));

    const cx = cells.reduce((s, c) => s + c.x, 0) / cells.length;

    const cy = cells.reduce((s, c) => s + c.y, 0) / cells.length;

    return { cx, cy, size: size * UNIT * 0.86 };
}
