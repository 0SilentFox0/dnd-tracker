import type { BiomeDef } from '../biomes';
import { type GenDraft, inDraft, keyAt } from '../draft';
import type { GenParams } from '../types';
import { buildHouse, type HousePlan, planHouses } from './house';
import { freeZone, placeInZone, scatterIn } from './shared';

import { parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { clamp } from '@/lib/utils/common/clamp';
import { type Rng, shuffled } from '@/lib/utils/common/rng';

const ORTHO = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
] as const;

function nearRoad(d: GenDraft, reach: number): string[] {
    const out = new Set<string>();

    for (const k of d.road) {
        const { x, y } = parseCellKey(k);

        for (let dy = -reach; dy <= reach; dy++)
            for (let dx = -reach; dx <= reach; dx++) {
                const n = keyAt(x + dx, y + dy);

                if (inDraft(d, x + dx, y + dy) && !d.keepClear.has(n)) out.add(n);
            }
    }

    return [...out];
}

function placeDecor(d: GenDraft, rnd: Rng): void {
    const zone = freeZone(d);

    const want = clamp(Math.round(d.road.size / 12), 2, 8);

    const cells = nearRoad(d, 2);

    let placed = scatterIn(d, zone, rnd, cells, ['well'], 1);

    if (rnd() < 0.5) placed += scatterIn(d, zone, rnd, cells, ['fountain'], 1);

    scatterIn(d, zone, rnd, cells, ['cart', 'barrel', 'crate'], Math.max(0, want - placed));
}

function placeStreetLights(d: GenDraft, rnd: Rng): void {
    const zone = freeZone(d);

    const spots = new Set<string>();

    for (const k of d.road) {
        const { x, y } = parseCellKey(k);

        for (const [dx, dy] of ORTHO) {
            const n = keyAt(x + dx, y + dy);

            if (inDraft(d, x + dx, y + dy) && !d.keepClear.has(n)) spots.add(n);
        }
    }

    const want = clamp(Math.round(d.road.size / 10), 2, 6);

    const lit: { x: number; y: number }[] = [];

    for (const k of shuffled(rnd, [...spots])) {
        if (lit.length >= want) break;

        const { x, y } = parseCellKey(k);

        if (lit.some((q) => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) < 4)) continue;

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
