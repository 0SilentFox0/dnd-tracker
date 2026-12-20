import {
    cellKey,
    orthoNeighbors,
    parseCellKey,
} from '@/lib/utils/battle/grid/geometry';
import type { BattleMapConfig, MazeShape } from '@/types/battle-grid';

type Inside = (nx: number, ny: number) => boolean;

const SHAPES: Record<MazeShape, Inside | null> = {
    square: null,
    circle: (nx, ny) => nx * nx + ny * ny <= 1,
    diamond: (nx, ny) => Math.abs(nx) + Math.abs(ny) <= 1,
    cross: (nx, ny) => Math.abs(nx) <= 0.4 || Math.abs(ny) <= 0.4,
    ring: (nx, ny) => {
        const r2 = nx * nx + ny * ny;

        return r2 <= 1 && r2 >= 0.38 * 0.38;
    },
    octagon: (nx, ny) =>
        Math.abs(nx) <= 1 && Math.abs(ny) <= 1 && Math.abs(nx) + Math.abs(ny) <= 1.5,
};

function largestComponent(
    cells: Set<string>,
    grid: { cols: number; rows: number }
): Set<string> {
    const seen = new Set<string>();

    let best: string[] = [];

    for (const start of cells) {
        if (seen.has(start)) continue;

        const comp = [start];

        seen.add(start);

        for (let i = 0; i < comp.length; i++) {
            for (const n of orthoNeighbors(
                grid,
                parseCellKey(comp[i])
            )) {
                const k = cellKey(n);

                if (!cells.has(k) || seen.has(k)) continue;

                seen.add(k);
                comp.push(k);
            }
        }

        if (comp.length > best.length) best = comp;
    }

    return new Set(best);
}

const cache = new Map<string, ReadonlySet<string> | null>();

export function shapeCells(
    shape: MazeShape | undefined,
    cols: number,
    rows: number
): ReadonlySet<string> | null {
    const test = SHAPES[shape ?? 'square'];

    if (!test) return null;

    const id = `${shape}:${cols}x${rows}`;

    const hit = cache.get(id);

    if (hit !== undefined) return hit;

    const cx = (cols - 1) / 2;

    const cy = (rows - 1) / 2;

    const cells = new Set<string>();

    for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++)
            if (test((x - cx) / (cols / 2), (y - cy) / (rows / 2)))
                cells.add(cellKey({ x, y }));

    const out = largestComponent(cells, { cols, rows });

    cache.set(id, out);

    return out;
}

export function shapeOutside(
    shape: MazeShape | undefined,
    cols: number,
    rows: number
): string[] {
    const inside = shapeCells(shape, cols, rows);

    if (!inside) return [];

    const out: string[] = [];

    for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++)
            if (!inside.has(cellKey({ x, y }))) out.push(cellKey({ x, y }));

    return out;
}

export function blockedWithShape(
    map: Pick<BattleMapConfig, 'cols' | 'rows' | 'blocked' | 'maze'>,
    shape: MazeShape | undefined
): string[] | undefined {
    const { cols, rows } = map;

    const old = new Set(shapeOutside(map.maze?.shape, cols, rows));

    const next = new Set([
        ...(map.blocked ?? []).filter((key) => !old.has(key)),
        ...shapeOutside(shape, cols, rows),
    ]);

    return next.size ? [...next] : undefined;
}
