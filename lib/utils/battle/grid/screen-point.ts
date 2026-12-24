import { edgeCellsOf, edgeSegment, edgesOfCell } from './edge-keys';
import { gridOf, inBounds } from './geometry';
import { HEX_H, hexPointToCell } from './hex';
import { cellCenter, UNIT } from './layout';
import { formatEdgeKey } from './walls';

import { clamp } from '@/lib/utils/common/clamp';
import type { BattleMapConfig, GridKind, GridPoint } from '@/types/battle-grid';

export interface ScreenMatrix {
    a: number;
    b: number;
    c: number;
    d: number;
    e: number;
    f: number;
}

export function cellAtScreenPoint(
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    ctm: ScreenMatrix,
    clientX: number,
    clientY: number,
    grid: GridKind = 'square'
): GridPoint | null {
    const det = ctm.a * ctm.d - ctm.b * ctm.c;

    if (!det) return null;

    const dx = clientX - ctm.e;

    const dy = clientY - ctm.f;

    if (grid === 'hex') {
        const cell = hexPointToCell(
            (ctm.d * dx - ctm.c * dy) / det,
            (ctm.a * dy - ctm.b * dx) / det
        );

        return cell.x >= 0 &&
            cell.y >= 0 &&
            cell.x < map.cols &&
            cell.y < map.rows
            ? cell
            : null;
    }

    const x = Math.floor((ctm.d * dx - ctm.c * dy) / det / UNIT);

    const y = Math.floor((ctm.a * dy - ctm.b * dx) / det / UNIT);

    return x >= 0 && y >= 0 && x < map.cols && y < map.rows ? { x, y } : null;
}

export function screenToUnit(
    ctm: ScreenMatrix,
    clientX: number,
    clientY: number
): { x: number; y: number } | null {
    const det = ctm.a * ctm.d - ctm.b * ctm.c;

    if (!det) return null;

    const dx = clientX - ctm.e;

    const dy = clientY - ctm.f;

    return {
        x: (ctm.d * dx - ctm.c * dy) / det,
        y: (ctm.a * dy - ctm.b * dx) / det,
    };
}

export function cellScreenPoint(
    ctm: ScreenMatrix,
    p: GridPoint,
    grid: GridKind = 'square'
): { x: number; y: number } {
    const { x: ux, y: uy } = cellCenter(p, grid);

    return {
        x: ctm.a * ux + ctm.c * uy + ctm.e,
        y: ctm.b * ux + ctm.d * uy + ctm.f,
    };
}

const EDGE_TOLERANCE = 0.35;

const HEX_EDGE_TOLERANCE = (EDGE_TOLERANCE * HEX_H) / 2;

function distToSegment(
    p: { x: number; y: number },
    a: { x: number; y: number },
    b: { x: number; y: number }
): number {
    const dx = b.x - a.x;

    const dy = b.y - a.y;

    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);

    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function hexEdgeAtPoint(
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    x: number,
    y: number,
    tolerance: number
): string | null {
    const cell = hexPointToCell(x, y);

    let best: string | null = null;

    let bestDist = tolerance;

    for (const edge of edgesOfCell('hex', cell)) {
        const [a, b] = edgeCellsOf('hex', edge);

        if (!inBounds(map, a) || !inBounds(map, b)) continue;

        const [p, q] = edgeSegment('hex', edge);

        const d = distToSegment({ x, y }, p, q);

        if (d <= bestDist) {
            best = edge;
            bestDist = d;
        }
    }

    return best;
}

export function edgeAtScreenPoint(
    map: Pick<BattleMapConfig, 'cols' | 'rows' | 'gridType'>,
    x: number,
    y: number,
    tolerance?: number
): string | null {
    if (gridOf(map) === 'hex')
        return hexEdgeAtPoint(map, x, y, tolerance ?? HEX_EDGE_TOLERANCE);

    return squareEdgeAtPoint(map, x, y, tolerance ?? EDGE_TOLERANCE);
}

function squareEdgeAtPoint(
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    x: number,
    y: number,
    tolerance: number
): string | null {
    const fx = x / UNIT;

    const fy = y / UNIT;

    if (fx < 0 || fy < 0 || fx > map.cols || fy > map.rows) return null;

    const vx = Math.round(fx);

    const hy = Math.round(fy);

    const dVertical = Math.abs(fx - vx);

    const dHorizontal = Math.abs(fy - hy);

    const vertical = dVertical <= dHorizontal;

    if (Math.min(dVertical, dHorizontal) > tolerance) return null;

    if (vertical) {
        const row = Math.min(Math.floor(fy), map.rows - 1);

        return vx > 0 && vx < map.cols
            ? formatEdgeKey({ x: vx - 1, y: row }, 'e')
            : null;
    }

    const col = Math.min(Math.floor(fx), map.cols - 1);

    return hy > 0 && hy < map.rows
        ? formatEdgeKey({ x: col, y: hy - 1 }, 's')
        : null;
}
