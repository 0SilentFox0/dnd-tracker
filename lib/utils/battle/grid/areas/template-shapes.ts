import { cellLine, gridOf, isPlayable } from '@/lib/utils/battle/grid/geometry';
import {
    CUBE_DIRS,
    cubeLerp,
    cubeRound,
    cubeStep,
    fromCube,
    hexCenter,
    hexDisk,
    hexDistance,
    toCube,
} from '@/lib/utils/battle/grid/hex';
import { edgeBlocks } from '@/lib/utils/battle/grid/obstacles/edges';
import type { BattleMapConfig, GridKind, GridPoint } from '@/types/battle/grid';

const CONE_TAN = 0.5;

const EPS = 1e-9;

const HEX_CONE_TAN = Math.tan(Math.PI / 6);

export function circleCells(
    r: number,
    aim: GridPoint,
    grid: GridKind
): GridPoint[] {
    if (grid === 'hex') return hexDisk(aim, r);

    const out: GridPoint[] = [];

    for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++)
            out.push({ x: aim.x + dx, y: aim.y + dy });
    }

    return out;
}

export function exactCircleCells(
    r: number,
    aim: GridPoint,
    grid: GridKind
): GridPoint[] {
    if (grid === 'hex') return circleCells(r, aim, grid);

    const out: GridPoint[] = [];

    for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy <= r * r)
                out.push({ x: aim.x + dx, y: aim.y + dy });
        }
    }

    return out;
}

export function emanationCells(
    r: number,
    origin: GridPoint[],
    grid: GridKind
): GridPoint[] {
    return origin.flatMap((o) => circleCells(r, o, grid));
}

export function cubeCells(
    r: number,
    aim: GridPoint,
    grid: GridKind
): GridPoint[] {
    if (grid === 'hex') return hexDisk(aim, Math.floor(r / 2));

    const x0 = aim.x - Math.floor((r - 1) / 2);

    const y0 = aim.y - Math.floor((r - 1) / 2);

    const out: GridPoint[] = [];

    for (let y = y0; y < y0 + r; y++) {
        for (let x = x0; x < x0 + r; x++) out.push({ x, y });
    }

    return out;
}

export function crossCells(
    r: number,
    aim: GridPoint,
    grid: GridKind
): GridPoint[] {
    const out: GridPoint[] = [aim];

    if (grid === 'hex') {
        const c = toCube(aim);

        for (const d of CUBE_DIRS)
            for (let i = 1; i <= r; i++) out.push(fromCube(cubeStep(c, d, i)));

        return out;
    }

    for (let d = 1; d <= r; d++)
        out.push(
            { x: aim.x + d, y: aim.y },
            { x: aim.x - d, y: aim.y },
            { x: aim.x, y: aim.y + d },
            { x: aim.x, y: aim.y - d }
        );

    return out;
}

function hexConeCells(r: number, apex: GridPoint, aim: GridPoint): GridPoint[] {
    const o = hexCenter(apex);

    const t = hexCenter(aim);

    const ax = t.x - o.x;

    const ay = t.y - o.y;

    if (ax === 0 && ay === 0) return [];

    return hexDisk(apex, r).filter((c) => {
        if (c.x === apex.x && c.y === apex.y) return false;

        const p = hexCenter(c);

        const dx = p.x - o.x;

        const dy = p.y - o.y;

        const dot = dx * ax + dy * ay;

        const cross = Math.abs(dx * ay - dy * ax);

        return dot > 0 && cross <= HEX_CONE_TAN * dot + EPS;
    });
}

export function coneCells(
    r: number,
    apex: GridPoint,
    aim: GridPoint,
    grid: GridKind
): GridPoint[] {
    if (grid === 'hex') return hexConeCells(r, apex, aim);

    const ax = aim.x - apex.x;

    const ay = aim.y - apex.y;

    const out: GridPoint[] = [];

    for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
            if (dx === 0 && dy === 0) continue;

            const dot = dx * ax + dy * ay;

            const cross = Math.abs(dx * ay - dy * ax);

            if (dot > 0 && cross <= CONE_TAN * dot + EPS)
                out.push({ x: apex.x + dx, y: apex.y + dy });
        }
    }

    return out;
}

function hexRayCells(
    map: BattleMapConfig,
    from: GridPoint,
    through: GridPoint,
    opts: { maxCells: number; stopAtTarget?: boolean }
): GridPoint[] {
    const len = hexDistance(from, through);

    if (len === 0) return [];

    const a = toCube(from);

    const b = toCube(through);

    const k = opts.maxCells / len;

    const end = opts.stopAtTarget
        ? through
        : fromCube(cubeRound(cubeLerp(a, b, k)));

    const out: GridPoint[] = [];

    let prev = from;

    for (const c of cellLine(from, end, 'hex').slice(1, opts.maxCells + 1)) {
        if (!isPlayable(map, c) || edgeBlocks(map, prev, c, 'fire')) break;

        prev = c;

        out.push(c);
    }

    return out;
}

export function rayCells(
    map: BattleMapConfig,
    from: GridPoint,
    through: GridPoint,
    opts: { maxCells: number; stopAtTarget?: boolean }
): GridPoint[] {
    const grid = gridOf(map);

    if (grid === 'hex') return hexRayCells(map, from, through, opts);

    const vx = through.x - from.x;

    const vy = through.y - from.y;

    const len = Math.max(Math.abs(vx), Math.abs(vy));

    if (len === 0) return [];

    const end = opts.stopAtTarget
        ? through
        : {
              x: from.x + Math.round((vx * opts.maxCells) / len),
              y: from.y + Math.round((vy * opts.maxCells) / len),
          };

    const out: GridPoint[] = [];

    let prev = from;

    for (const c of cellLine(from, end, grid).slice(1, opts.maxCells + 1)) {
        if (!isPlayable(map, c) || edgeBlocks(map, prev, c, 'fire')) break;

        prev = c;

        out.push(c);
    }

    return out;
}
