import { cellAt, type GenDraft, inDraft, keyAt } from '../draft';
import { floorCodes } from '../floor-codes';
import { HOUSE_LAMP } from '../passes/light';
import type { GenParams } from '../types';

import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { edgeCellsOf } from '@/lib/utils/battle/grid/edge-keys';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { UNIT, unitOf } from '@/lib/utils/battle/grid/layout';
import { roomPerimeter } from '@/lib/utils/battle/map-art/room';
import type { Rng } from '@/lib/utils/common/rng';

export interface HousePlan {
    x0: number;
    y0: number;
    w: number;
    h: number;
    /** edge key of the single door */
    door: string;
}

const SIZES = [
    [4, 4],
    [5, 4],
    [4, 5],
    [5, 5],
    [6, 5],
    [5, 6],
] as const;

const WALL = 'wood';

const dimsOf = (d: GenDraft) => ({ cols: d.cols, rows: d.rows, gridType: 'square' as const });

const rectKeys = (x0: number, y0: number, w: number, h: number, margin = 0): string[] => {
    const keys: string[] = [];

    for (let y = y0 - margin; y < y0 + h + margin; y++)
        for (let x = x0 - margin; x < x0 + w + margin; x++) keys.push(keyAt(x, y));

    return keys;
}

// cheap reject before the costly perimeter walk
function touchesRoad(d: GenDraft, x0: number, y0: number, w: number, h: number): boolean {
    for (let x = x0; x < x0 + w; x++)
        if (d.road.has(keyAt(x, y0 - 1)) || d.road.has(keyAt(x, y0 + h))) return true;

    for (let y = y0; y < y0 + h; y++)
        if (d.road.has(keyAt(x0 - 1, y)) || d.road.has(keyAt(x0 + w, y))) return true;

    return false;
}

/** perimeter edges whose outside cell is a road cell and whose inside cell is not a rect corner */
function doorCandidates(d: GenDraft, x0: number, y0: number, w: number, h: number): string[] {
    const x1 = x0 + w - 1;

    const y1 = y0 + h - 1;

    const inside = (c: { x: number; y: number }) => c.x >= x0 && c.x <= x1 && c.y >= y0 && c.y <= y1;

    const { edges } = roomPerimeter(dimsOf(d), { x: x0, y: y0 }, { x: x1, y: y1 });

    return edges.filter((e) => {
        const [c1, c2] = edgeCellsOf('square', e);

        const [inner, outer] = inside(c1) ? [c1, c2] : [c2, c1];

        const corner = (inner.x === x0 || inner.x === x1) && (inner.y === y0 || inner.y === y1);

        return !corner && d.road.has(cellKey(outer));
    });
}

export function planHouses(d: GenDraft, rnd: Rng, count: number): HousePlan[] {
    if (!d.road.size) return [];

    const cx = d.cols / 2;

    const cy = d.rows / 2;

    const jitter = d.cols + d.rows;

    const found: { x0: number; y0: number; w: number; h: number; score: number; doors: string[] }[] = [];

    // one cell off the border: perimeter walls need an in-map neighbour
    for (const [w, h] of SIZES)
        for (let y0 = 1; y0 + h <= d.rows - 1; y0++)
            for (let x0 = 1; x0 + w <= d.cols - 1; x0++) {
                if (!touchesRoad(d, x0, y0, w, h)) continue;

                if (rectKeys(x0, y0, w, h).some((k) => d.keepClear.has(k))) continue;

                const doors = doorCandidates(d, x0, y0, w, h);

                if (!doors.length) continue;

                const score = (x0 + w / 2 - cx) ** 2 + (y0 + h / 2 - cy) ** 2 + rnd() * jitter;

                found.push({ x0, y0, w, h, score, doors });
            }

    found.sort((a, b) => a.score - b.score);

    const taken = new Set<string>();

    const plans: HousePlan[] = [];

    for (const f of found) {
        if (plans.length >= count) break;

        if (rectKeys(f.x0, f.y0, f.w, f.h).some((k) => taken.has(k))) continue;

        rectKeys(f.x0, f.y0, f.w, f.h, 1).forEach((k) => taken.add(k));
        plans.push({ x0: f.x0, y0: f.y0, w: f.w, h: f.h, door: f.doors[Math.floor(rnd() * f.doors.length)] });
    }

    return plans;
}

export function buildHouse(d: GenDraft, p: GenParams, h: HousePlan): void {
    const { edges, cells } = roomPerimeter(
        dimsOf(d),
        { x: h.x0, y: h.y0 },
        { x: h.x0 + h.w - 1, y: h.y0 + h.h - 1 }
    );

    for (const e of edges) d.walls[e] = WALL;

    d.openings[h.door] = { kind: 'door', material: 'wood' };

    const floor = floorCodes('wood-planks')[0];

    for (const c of cells) d.floor[cellAt(d, c.x, c.y)] = floor;

    for (let y = h.y0 - 1; y <= h.y0 + h.h; y++)
        for (let x = h.x0 - 1; x <= h.x0 + h.w; x++)
            if (inDraft(d, x, y)) d.keepClear.add(keyAt(x, y));

    if (p.timeOfDay !== 'day' && d.lights.length < MAP_ART_LIMITS.lights)
        d.lights.push({
            id: `gen-light-${d.lights.length}`,
            x: (h.x0 + h.w / 2) * UNIT,
            y: (h.y0 + h.h / 2) * UNIT,
            radius: unitOf(Math.max(h.w, h.h)),
            ...HOUSE_LAMP,
        });
}
