import { hexDistance, hexLine, hexNeighbors, hexRing } from './hex';

import type {
    BattleMapConfig,
    GridKind,
    GridPoint,
    TerrainCell,
} from '@/types/battle-grid';

export const gridOf = (
    map: Pick<BattleMapConfig, 'gridType'> | null | undefined
): GridKind => map?.gridType ?? 'square';

const DIRS = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
] as const;

export function cellKey(p: GridPoint): string {
    return `${p.x}:${p.y}`;
}

export function parseCellKey(key: string): GridPoint {
    const [x, y] = key.split(':').map(Number);

    return { x, y };
}

export const samePoint = (a: GridPoint, b: GridPoint): boolean =>
    a.x === b.x && a.y === b.y;

export const ORTHO_DIRS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
] as const;

export function neighbors(
    p: GridPoint,
    grid: GridKind = 'square'
): GridPoint[] {
    if (grid === 'hex') return hexNeighbors(p);

    return DIRS.map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy }));
}

export function orthoNeighbors(
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    p: GridPoint
): GridPoint[] {
    return ORTHO_DIRS.map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy })).filter(
        (n) => inBounds(map, n)
    );
}

export function stepNeighbors(
    map: Pick<BattleMapConfig, 'cols' | 'rows' | 'gridType'>,
    p: GridPoint
): GridPoint[] {
    if (gridOf(map) === 'hex')
        return hexNeighbors(p).filter((n) => inBounds(map, n));

    return orthoNeighbors(map, p);
}

export function cellDistance(
    a: GridPoint,
    b: GridPoint,
    grid: GridKind = 'square'
): number {
    if (grid === 'hex') return hexDistance(a, b);

    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

export function cellLine(
    from: GridPoint,
    to: GridPoint,
    grid: GridKind = 'square'
): GridPoint[] {
    if (grid === 'hex') return hexLine(from, to);

    if (![from.x, from.y, to.x, to.y].every(Number.isFinite)) return [];

    const a = { x: Math.round(from.x), y: Math.round(from.y) };

    const b = { x: Math.round(to.x), y: Math.round(to.y) };

    const out = [a];

    everyLineStep(a.x, a.y, b.x, b.y, (_px, _py, x, y) => out.push({ x, y }) > 0);

    return out;
}

/** Walks the square line without building a list; false as soon as `step` refuses one. */
export function everyLineStep(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    step: (px: number, py: number, x: number, y: number) => boolean
): boolean {
    const dx = Math.abs(bx - ax);

    const dy = -Math.abs(by - ay);

    const sx = ax < bx ? 1 : -1;

    const sy = ay < by ? 1 : -1;

    let x = ax;

    let y = ay;

    let err = dx + dy;

    while (x !== bx || y !== by) {
        const px = x;

        const py = y;

        const e2 = 2 * err;

        if (e2 >= dy) {
            err += dy;
            x += sx;
        }

        if (e2 <= dx) {
            err += dx;
            y += sy;
        }

        if (!step(px, py, x, y)) return false;
    }

    return true;
}

export function inBounds(
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    p: GridPoint
): boolean {
    return p.x >= 0 && p.y >= 0 && p.x < map.cols && p.y < map.rows;
}

const EMPTY_SET: ReadonlySet<string> = new Set();

const blockedCache = new WeakMap<string[], Set<string>>();

export function blockedSet(
    map: Pick<BattleMapConfig, 'blocked'>
): ReadonlySet<string> {
    const list = map.blocked;

    if (!list?.length) return EMPTY_SET;

    let set = blockedCache.get(list);

    if (!set) {
        set = new Set(list);
        blockedCache.set(list, set);
    }

    return set;
}

const impassableCache = new WeakMap<Record<string, TerrainCell>, Set<string>>();

export function impassableSet(
    map: Pick<BattleMapConfig, 'terrain'>
): ReadonlySet<string> {
    const terrain = map.terrain;

    if (!terrain) return EMPTY_SET;

    let set = impassableCache.get(terrain);

    if (!set) {
        set = new Set(
            Object.keys(terrain).filter(
                (k) =>
                    terrain[k].kind === 'wall' || terrain[k].kind === 'barrier'
            )
        );
        impassableCache.set(terrain, set);
    }

    return set;
}

const difficultCache = new WeakMap<Record<string, TerrainCell>, Set<string>>();

export function difficultSet(
    map: Pick<BattleMapConfig, 'terrain'>
): ReadonlySet<string> {
    const terrain = map.terrain;

    if (!terrain) return EMPTY_SET;

    let set = difficultCache.get(terrain);

    if (!set) {
        set = new Set(
            Object.keys(terrain).filter(
                (k) => terrain[k].kind === 'difficult' || terrain[k].difficult
            )
        );
        difficultCache.set(terrain, set);
    }

    return set;
}

export function isPlayable(
    map: Pick<BattleMapConfig, 'cols' | 'rows' | 'blocked' | 'terrain'>,
    p: GridPoint
): boolean {
    if (!inBounds(map, p)) return false;

    const key = cellKey(p);

    return !blockedSet(map).has(key) && !impassableSet(map).has(key);
}

export type Margins = {
    top: number;
    right: number;
    bottom: number;
    left: number;
};

export function marginCells(
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    n: number | Margins
): string[] {
    const m: Margins =
        typeof n === 'number' ? { top: n, right: n, bottom: n, left: n } : n;

    const keys: string[] = [];

    for (let y = 0; y < map.rows; y++) {
        for (let x = 0; x < map.cols; x++) {
            if (
                x < m.left ||
                y < m.top ||
                x >= map.cols - m.right ||
                y >= map.rows - m.bottom
            )
                keys.push(cellKey({ x, y }));
        }
    }

    return keys;
}

export function footprint(
    anchor: GridPoint,
    size: number,
    grid: GridKind
): GridPoint[] {
    if (size <= 1 || grid === 'hex') return [anchor];

    const cells: GridPoint[] = [];

    for (let dy = 0; dy < size; dy++) {
        for (let dx = 0; dx < size; dx++)
            cells.push({ x: anchor.x + dx, y: anchor.y + dy });
    }

    return cells;
}

export function footprintDistance(
    a: GridPoint[],
    b: GridPoint[],
    grid: GridKind = 'square'
): number {
    let best = Infinity;

    for (const p of a) {
        for (const q of b) best = Math.min(best, cellDistance(p, q, grid));
    }

    return best;
}

export function closestCell(
    cells: GridPoint[],
    to: GridPoint[],
    grid: GridKind = 'square'
): GridPoint {
    return cells.reduce(
        (best, c) =>
            footprintDistance(to, [c], grid) <
            footprintDistance(to, [best], grid)
                ? c
                : best,
        cells[0]
    );
}

export function allCells(
    map: Pick<BattleMapConfig, 'cols' | 'rows'>
): GridPoint[] {
    const all: GridPoint[] = [];

    for (let y = 0; y < map.rows; y++) {
        for (let x = 0; x < map.cols; x++) all.push({ x, y });
    }

    return all;
}

export const mapCentre = (
    map: Pick<BattleMapConfig, 'cols' | 'rows'>
): GridPoint => ({ x: Math.floor(map.cols / 2), y: Math.floor(map.rows / 2) });

export function* cellsByRing(
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    from: GridPoint,
    grid: GridKind = 'square'
): Generator<GridPoint> {
    if (map.cols <= 0 || map.rows <= 0) return;

    if (grid === 'hex') {
        const last = Math.max(
            hexDistance(from, { x: 0, y: 0 }),
            hexDistance(from, { x: map.cols - 1, y: 0 }),
            hexDistance(from, { x: 0, y: map.rows - 1 }),
            hexDistance(from, { x: map.cols - 1, y: map.rows - 1 })
        );

        for (let d = 0; d <= last; d++) {
            for (const c of hexRing(from, d)) if (inBounds(map, c)) yield c;
        }

        return;
    }

    const last = Math.max(
        Math.abs(from.x),
        Math.abs(from.x - (map.cols - 1)),
        Math.abs(from.y),
        Math.abs(from.y - (map.rows - 1))
    );

    for (let d = 0; d <= last; d++) {
        const y0 = Math.max(0, from.y - d);

        const y1 = Math.min(map.rows - 1, from.y + d);

        for (let y = y0; y <= y1; y++) {
            if (Math.abs(y - from.y) === d) {
                const x0 = Math.max(0, from.x - d);

                const x1 = Math.min(map.cols - 1, from.x + d);

                for (let x = x0; x <= x1; x++) yield { x, y };

                continue;
            }

            const left = from.x - d;

            const right = from.x + d;

            if (left >= 0 && left < map.cols) yield { x: left, y };

            if (right !== left && right >= 0 && right < map.cols)
                yield { x: right, y };
        }
    }
}

export function cellsByDistance(
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    from: GridPoint,
    grid: GridKind = 'square'
): GridPoint[] {
    return [...cellsByRing(map, from, grid)];
}
