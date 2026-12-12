import type { BiomeDef } from '../biomes';
import { freeAt, type GenDraft, keyAt } from '../draft';
import type { GenParams } from '../types';
import { buildHouse, type HousePlan, planHouses } from './house';
import { freeZone, placeInZone, scatterIn } from './shared';

import { ORTHO_DIRS, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { clamp } from '@/lib/utils/common/clamp';
import { type Rng, shuffled } from '@/lib/utils/common/rng';

const DECOR_REACH = 2;

const LIGHT_MIN_GAP = 4;

const DECOR_OFFSETS = Array.from(
    { length: (2 * DECOR_REACH + 1) ** 2 },
    (_, i) => [(i % (2 * DECOR_REACH + 1)) - DECOR_REACH, Math.floor(i / (2 * DECOR_REACH + 1)) - DECOR_REACH] as const
);

/** free cells at the offsets from any road cell, in road-then-offset order */
function fringe(d: GenDraft, offsets: readonly (readonly [number, number])[]): string[] {
    const out = new Set<string>();

    for (const k of d.road) {
        const { x, y } = parseCellKey(k);

        for (const [dx, dy] of offsets) if (freeAt(d, x + dx, y + dy)) out.add(keyAt(x + dx, y + dy));
    }

    return [...out];
}

function placeDecor(d: GenDraft, rnd: Rng): void {
    const zone = freeZone(d);

    const want = clamp(Math.round(d.road.size / 12), 2, 8);

    const cells = fringe(d, DECOR_OFFSETS);

    let placed = scatterIn(d, zone, rnd, cells, ['well'], 1);

    if (rnd() < 0.5) placed += scatterIn(d, zone, rnd, cells, ['fountain'], 1);

    scatterIn(d, zone, rnd, cells, ['cart', 'barrel', 'crate'], Math.max(0, want - placed));
}

function placeStreetLights(d: GenDraft, rnd: Rng): void {
    const zone = freeZone(d);

    const spots = fringe(d, ORTHO_DIRS);

    const want = clamp(Math.round(d.road.size / 10), 2, 6);

    const lit: { x: number; y: number }[] = [];

    for (const k of shuffled(rnd, spots)) {
        if (lit.length >= want) break;

        const { x, y } = parseCellKey(k);

        if (lit.some((q) => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) < LIGHT_MIN_GAP)) continue;

        if (placeInZone(d, zone, 'brazier', x, y)) lit.push({ x, y });
    }
}

export function placeVillage(d: GenDraft, p: GenParams, _b: BiomeDef, rnd: Rng): HousePlan[] {
    const plans = planHouses(d, rnd, 1 + Math.floor(rnd() * 2));

    for (const h of plans) buildHouse(d, p, h);

    placeDecor(d, rnd);

    if (p.timeOfDay !== 'day') placeStreetLights(d, rnd);

    return plans;
}
