import { edgeCellsOf, edgeSegment, edgesOfCell } from './edge-keys';
import { blockedSet, cellKey, footprint, gridOf, inBounds } from './geometry';
import {
    HEX_H,
    HEX_R,
    hexCenter,
    hexMapSize,
    hexPointToCell,
    hexPolygon,
} from './hex';
import { footprintSizeOf } from './occupancy';
import { formatEdgeKey } from './walls';

import { MAP_LIMITS } from '@/lib/constants/map-limits';
import { clamp } from '@/lib/utils/common/clamp';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridKind, GridPoint } from '@/types/battle-grid';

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

export function cellAtUnitPoint(
    p: { x: number; y: number },
    grid: GridKind = 'square'
): GridPoint {
    if (grid === 'hex') return hexPointToCell(p.x, p.y);

    return { x: Math.floor(p.x / UNIT), y: Math.floor(p.y / UNIT) };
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

export function fitMapBox(
    avail: { width: number; height: number },
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    grid: GridKind = 'square'
): { width: number; height: number } {
    const span = gridMetrics(grid).size(map);

    const ratio = span.width / span.height;

    return {
        width: Math.min(avail.width, avail.height * ratio),
        height: Math.min(avail.height, avail.width / ratio),
    };
}

export interface MapView {
    width: number;
    height: number;
    rotated: boolean;
    grow: number;
}

export function viewCellPx(
    view: Pick<MapView, 'width' | 'rotated'>,
    win: { cols: number; rows: number }
): number {
    return view.width / (view.rotated ? win.rows : win.cols);
}

const ROTATE_MIN_RATIO = 1.15;

export const MIN_TAP_CELL_PX = 30;

export const MAX_FIT_CELL_PX = 96;

export const PHONE_FOCUS_CELL_PX = 44;

export function fitMapView(
    avail: { width: number; height: number },
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    {
        rotatable = false,
        bothWays = false,
        fillWidth = false,
        taller = 1,
        minCell = 0,
        maxCell = 0,
        grid = 'square',
        cover,
        alwaysRotate = false,
    }: {
        rotatable?: boolean;
        bothWays?: boolean;
        fillWidth?: boolean;
        taller?: number;
        minCell?: number;
        maxCell?: number;
        grid?: GridKind;
        /** max cropped share of the box before falling back to contain; omit to disable */
        cover?: number;
        /** rotatable: a landscape map in a portrait box is always turned, whatever the gain */
        alwaysRotate?: boolean;
    } = {}
): MapView {
    const hex = grid === 'hex';

    const landscapeMapInPortrait =
        avail.height > avail.width &&
        (alwaysRotate
            ? map.cols > map.rows
            : map.cols >= map.rows * ROTATE_MIN_RATIO);

    const portraitMapInLandscape =
        bothWays &&
        avail.width > avail.height &&
        map.rows >= map.cols * ROTATE_MIN_RATIO;

    const rotated =
        !hex &&
        ((rotatable && landscapeMapInPortrait) || portraitMapInLandscape);

    const shown = rotated ? { cols: map.rows, rows: map.cols } : map;

    const span = gridMetrics(grid).size(shown);

    const ratio = span.width / span.height;

    const contain = () =>
        fillWidth
            ? {
                  width: avail.width,
                  height: hex
                      ? (avail.width * span.height) / span.width
                      : (avail.width * shown.rows) / shown.cols,
              }
            : fitMapBox(
                  { width: avail.width, height: avail.height * taller },
                  shown,
                  grid
              );

    const covered = {
        width: Math.max(avail.width, avail.height * ratio),
        height: Math.max(avail.height, avail.width / ratio),
    };

    const cropped =
        1 -
        Math.min(
            avail.width / (covered.width || 1),
            avail.height / (covered.height || 1)
        );

    const fitted =
        cover !== undefined && avail.width > 0 && cropped <= cover
            ? covered
            : contain();

    const capScale =
        maxCell > 0 && fitted.width > 0
            ? Math.min(
                  1,
                  (maxCell * (span.width / UNIT)) / fitted.width
              )
            : 1;

    const box = {
        width: fitted.width * capScale,
        height: fitted.height * capScale,
    };

    const grow =
        box.width > 0
            ? Math.max(1, (minCell * (span.width / UNIT)) / box.width)
            : 1;

    return {
        width: box.width * grow,
        height: box.height * grow,
        rotated,
        grow,
    };
}

export type GridWindow = {
    x: number;
    y: number;
    cols: number;
    rows: number;
    cells?: string[];
};

const boundsCache = new WeakMap<string[], Map<string, GridWindow>>();

export function playableBounds(
    map: Pick<BattleMapConfig, 'cols' | 'rows' | 'blocked'>
): GridWindow {
    const { cols, rows, blocked: list } = map;

    const whole = { x: 0, y: 0, cols, rows };

    if (!list?.length) return whole;

    const size = `${cols}:${rows}`;

    const cached = boundsCache.get(list)?.get(size);

    if (cached) return cached;

    const blocked = blockedSet(map);

    const rowOpen = (y: number) => {
        for (let x = 0; x < cols; x++)
            if (!blocked.has(cellKey({ x, y }))) return true;

        return false;
    };

    let y0 = 0;

    while (y0 < rows && !rowOpen(y0)) y0++;

    let result = whole;

    if (y0 < rows) {
        let y1 = rows - 1;

        while (!rowOpen(y1)) y1--;

        const colOpen = (x: number) => {
            for (let y = y0; y <= y1; y++)
                if (!blocked.has(cellKey({ x, y }))) return true;

            return false;
        };

        let x0 = 0;

        while (!colOpen(x0)) x0++;

        let x1 = cols - 1;

        while (!colOpen(x1)) x1--;

        result = { x: x0, y: y0, cols: x1 - x0 + 1, rows: y1 - y0 + 1 };
    }

    let bySize = boundsCache.get(list);

    if (!bySize) boundsCache.set(list, (bySize = new Map()));

    bySize.set(size, result);

    return result;
}

export interface RectLike {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

export function visibleGridWindow(
    input: {
        viewport: RectLike;
        ctm: ScreenMatrix;
        cols: number;
        rows: number;
        grid?: GridKind;
    },
    margin: number = MAP_LIMITS.chunk
): GridWindow {
    const { viewport, ctm, cols, rows, grid = 'square' } = input;

    const { colStep, rowStep } = gridMetrics(grid);

    const corners = [
        [viewport.left, viewport.top],
        [viewport.right, viewport.top],
        [viewport.left, viewport.bottom],
        [viewport.right, viewport.bottom],
    ].map(([x, y]) => screenToUnit(ctm, x, y));

    if (corners.some((c) => !c)) return { x: 0, y: 0, cols, rows };

    const xs = corners.map((c) => (c ? c.x / colStep : 0));

    const ys = corners.map((c) => (c ? c.y / rowStep : 0));

    const chunk = MAP_LIMITS.chunk;

    const x0 = Math.max(
        0,
        Math.floor((Math.min(...xs) - margin) / chunk) * chunk
    );

    const y0 = Math.max(
        0,
        Math.floor((Math.min(...ys) - margin) / chunk) * chunk
    );

    const x1 = Math.min(
        cols,
        Math.ceil((Math.max(...xs) + margin) / chunk) * chunk
    );

    const y1 = Math.min(
        rows,
        Math.ceil((Math.max(...ys) + margin) / chunk) * chunk
    );

    return {
        x: Math.min(x0, cols),
        y: Math.min(y0, rows),
        cols: Math.max(0, x1 - Math.min(x0, cols)),
        rows: Math.max(0, y1 - Math.min(y0, rows)),
    };
}
