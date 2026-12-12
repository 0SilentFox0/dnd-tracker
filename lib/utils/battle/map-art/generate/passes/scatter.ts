import { keyAt } from '../draft';
import { makeNoise } from '../noise';
import { footprintKeys, makeStamp } from '../place';
import type { Pass } from './pass';

import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { stampDef } from '@/lib/constants/map-art/stamps';
import { seedFrom } from '@/lib/utils/common/rng';

const ROTATIONS = [0, 90, 180, 270] as const;

const ATTEMPTS_PER_STAMP = 12;

export const scatterPass: Pass = (d, p, b, rnd) => {
    let free = 0;

    for (let y = 0; y < d.rows; y++)
        for (let x = 0; x < d.cols; x++) if (!d.keepClear.has(keyAt(x, y))) free++;

    const target = Math.min(
        MAP_ART_LIMITS.stamps,
        Math.round(free * b.baseCover * b.densityFactor[p.density])
    );

    const clump = makeNoise(seedFrom(rnd));

    const total = b.pool.reduce((sum, e) => sum + e.weight, 0);

    const occupied = new Set<string>();

    // the attempt bound is what guarantees termination when few cells are free
    for (
        let attempt = 0;
        attempt < target * ATTEMPTS_PER_STAMP && d.stamps.length < target;
        attempt++
    ) {
        const x = Math.floor(rnd() * d.cols);

        const y = Math.floor(rnd() * d.rows);

        if (rnd() >= clump(x, y) ** 1.5) continue;

        let t = rnd() * total;

        const entry = b.pool.find((e) => (t -= e.weight) < 0) ?? b.pool[0];

        const def = stampDef(entry.stamp);

        if (!def || x + def.cols > d.cols || y + def.rows > d.rows) continue;

        const keys = footprintKeys(def, x, y);

        if (keys.some((k) => d.keepClear.has(k) || occupied.has(k))) continue;

        d.stamps.push(
            makeStamp(def, x, y, {
                id: `gen-${d.stamps.length}`,
                rot: ROTATIONS[Math.floor(rnd() * 4)],
                flip: rnd() < 0.5,
            })
        );

        keys.forEach((k) => occupied.add(k));
    }
};
