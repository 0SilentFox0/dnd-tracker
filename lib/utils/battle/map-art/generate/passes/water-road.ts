import type { BiomeDef } from '../biomes';
import { cellAt, type GenDraft, inDraft, keyAt } from '../draft';
import { floorCodes } from '../floor-codes';
import { makeNoise } from '../noise';
import type { Pass } from './pass';

import { ORTHO_DIRS, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { clamp } from '@/lib/utils/common/clamp';
import { type Rng, seedFrom } from '@/lib/utils/common/rng';

/** A band of `width` cells crossing the map end to end; consecutive columns stay 4-connected. */
function band(
    d: GenDraft,
    rnd: Rng,
    o: { horizontal: boolean; width: number; straight: boolean }
): string[] {
    const along = o.horizontal ? d.cols : d.rows;

    const across = o.horizontal ? d.rows : d.cols;

    const w = Math.min(o.width, across);

    const max = across - w;

    const home = Math.floor(rnd() * (max + 1));

    const drift = Math.max(1, across * 0.25);

    const keys: string[] = [];

    let pos = home;

    for (let i = 0; i < along; i++) {
        const prev = pos;

        if (i > 0) {
            const r = rnd();

            let step = r < 0.25 ? -1 : r > 0.75 ? 1 : 0;

            if (o.straight && Math.abs(pos + step - home) > drift)
                step = pos > home ? -1 : 1;

            pos = clamp(pos + step, 0, max);
        }

        for (let a = Math.min(prev, pos); a <= Math.max(prev, pos) + w - 1; a++)
            keys.push(o.horizontal ? keyAt(i, a) : keyAt(a, i));
    }

    return keys;
}

function lakeCells(d: GenDraft, rnd: Rng): Set<string> {
    const noise = makeNoise(seedFrom(rnd));

    const cx = d.cols * (0.2 + 0.6 * rnd());

    const cy = d.rows * (0.2 + 0.6 * rnd());

    const rx = Math.max(1.5, d.cols * (0.15 + 0.15 * rnd()));

    const ry = Math.max(1.5, d.rows * (0.15 + 0.15 * rnd()));

    const deep = new Set<string>();

    for (let y = 0; y < d.rows; y++)
        for (let x = 0; x < d.cols; x++) {
            const m = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;

            if (m + (noise(x, y) - 0.5) * 0.7 < 1) deep.add(keyAt(x, y));
        }

    return deep;
}

export function carveWater(d: GenDraft, b: BiomeDef, rnd: Rng): void {
    let deep: Set<string>;

    if (rnd() < 0.5) deep = lakeCells(d, rnd);
    else {
        d.riverHorizontal = rnd() < 0.5;
        deep = new Set(
            band(d, rnd, {
                horizontal: d.riverHorizontal,
                width: 2 + Math.floor(rnd() * 2),
                straight: false,
            })
        );
    }

    const shallow = new Set<string>();

    for (const k of deep) {
        const { x, y } = parseCellKey(k);

        for (const [dx, dy] of ORTHO_DIRS) {
            const n = keyAt(x + dx, y + dy);

            if (inDraft(d, x + dx, y + dy) && !deep.has(n)) shallow.add(n);
        }
    }

    const paint = (keys: Set<string>, family: string) => {
        const code = floorCodes(family)[0];

        for (const k of keys) {
            const { x, y } = parseCellKey(k);

            if (!inDraft(d, x, y)) continue;

            d.floor[cellAt(d, x, y)] = code;
            d.keepClear.add(k);
        }
    };

    paint(deep, b.water.deep);
    paint(shallow, b.water.shallow);
}

export function carveRoad(d: GenDraft, b: BiomeDef, rnd: Rng): string[] {
    const deep = new Set(floorCodes(b.water.deep));

    const road = floorCodes(b.roadFamily)[0];

    const ford = floorCodes(b.water.shallow)[0];

    const keys = band(d, rnd, {
        horizontal: d.riverHorizontal === null ? d.cols >= d.rows : !d.riverHorizontal,
        width: 2,
        straight: true,
    });

    for (const k of keys) {
        const { x, y } = parseCellKey(k);

        const i = cellAt(d, x, y);

        // a road never runs through deep water: it becomes a ford
        d.floor[i] = deep.has(d.floor[i]) ? ford : road;
        d.keepClear.add(k);
        d.road.add(k);
    }

    return keys;
}

export const waterRoadPass: Pass = (d, p, b, rnd) => {
    if (p.water) carveWater(d, b, rnd);

    if (p.road) carveRoad(d, b, rnd);
};
