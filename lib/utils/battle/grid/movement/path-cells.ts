import { everyLineStep } from '@/lib/utils/battle/grid/geometry';
import type { GridPoint } from '@/types/battle/grid';

export interface PathRules {
    cols: number;
    rows: number;
    start: GridPoint;
    passable: (anchor: GridPoint) => boolean;
    standable: (anchor: GridPoint) => boolean;
    stepCost: (anchor: GridPoint) => number;
    stepBlocked: ((from: GridPoint, to: GridPoint) => boolean) | null;
}

export interface PathLimits {
    budget: number;
    /** Stop as soon as this cell has its cost. */
    target?: GridPoint;
    maxCells?: number;
}

export interface PathCells {
    /** Array length for data per cell: the map and the start, which may lie outside of it. */
    count: number;
    indexOf: (x: number, y: number) => number;
    pointOf: (index: number) => GridPoint;
    /** Cost of a step onto the cell, 0 when it is closed. */
    ground: (x: number, y: number) => number;
    blocked: (px: number, py: number, x: number, y: number) => boolean;
    /** The mover may end its walk here. */
    free: (x: number, y: number) => boolean;
    clearLine: (ax: number, ay: number, bx: number, by: number) => boolean;
}

const UNKNOWN = 0;

const CLOSED = 255;

const OPEN = 1;

const SHUT = 2;

/** Every question about a cell or a step is asked of the rules once per search. */
export function pathCells(rules: PathRules): PathCells {
    const { cols, rows, start, passable, standable, stepCost, stepBlocked } =
        rules;

    const outside = cols * rows;

    const inside = (x: number, y: number) =>
        x >= 0 && y >= 0 && x < cols && y < rows;

    const indexOf = (x: number, y: number) =>
        inside(x, y) ? y * cols + x : outside;

    const grounds = new Uint8Array(outside + 1);

    const ground = (x: number, y: number) => {
        if (!inside(x, y)) return 0;

        const i = y * cols + x;

        if (grounds[i] === UNKNOWN) {
            const cell = { x, y };

            grounds[i] = passable(cell) ? stepCost(cell) : CLOSED;
        }

        return grounds[i] === CLOSED ? 0 : grounds[i];
    };

    const steps = new Uint8Array(stepBlocked ? (outside + 1) * 9 : 0);

    const blocked = (px: number, py: number, x: number, y: number) => {
        if (!stepBlocked) return false;

        const i = indexOf(px, py) * 9 + (y - py + 1) * 3 + (x - px + 1);

        if (steps[i] === UNKNOWN)
            steps[i] = stepBlocked({ x: px, y: py }, { x, y }) ? SHUT : OPEN;

        return steps[i] === SHUT;
    };

    const ends = new Uint8Array(outside + 1);

    const free = (x: number, y: number) => {
        const i = indexOf(x, y);

        if (ends[i] === UNKNOWN) ends[i] = standable({ x, y }) ? OPEN : SHUT;

        return ends[i] === OPEN;
    };

    const easyStep = (px: number, py: number, x: number, y: number) =>
        ground(x, y) === 1 && !blocked(px, py, x, y);

    return {
        count: outside + 1,
        indexOf,
        pointOf: (i) =>
            i === outside
                ? start
                : { x: i % cols, y: Math.floor(i / cols) },
        ground,
        blocked,
        free,
        clearLine: (ax, ay, bx, by) => everyLineStep(ax, ay, bx, by, easyStep),
    };
}
