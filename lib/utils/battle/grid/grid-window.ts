import { blockedSet, cellKey } from './geometry';
import { gridMetrics } from './layout';
import { type ScreenMatrix, screenToUnit } from './screen-point';

import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import type { BattleMapConfig, GridKind } from '@/types/battle/grid';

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
