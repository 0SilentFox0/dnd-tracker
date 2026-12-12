import { keyAt } from '../draft';
import { makeNoise } from '../noise';
import { fitsDraft, footprintKeys, makeStamp, type StampRot } from '../place';
import type { Pass } from './pass';

import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { stampDef } from '@/lib/constants/map-art/stamps';
import { clamp } from '@/lib/utils/common/clamp';
import { seedFrom } from '@/lib/utils/common/rng';

const ROTATIONS: readonly StampRot[] = [0, 90, 180, 270];

const ATTEMPTS_PER_STAMP = 12;

export const scatterPass: Pass = (d, p, b, rnd) => {
    let free = 0;

    for (let y = 0; y < d.rows; y++)
        for (let x = 0; x < d.cols; x++) if (!d.keepClear.has(keyAt(x, y))) free++;

    const start = d.stamps.length;

    const target = clamp(
        Math.round(free * b.baseCover * b.densityFactor[p.density]),
        0,
        Math.max(0, MAP_ART_LIMITS.stamps - start)
    );

    const clump = makeNoise(seedFrom(rnd));

    const total = b.pool.reduce((sum, e) => sum + e.weight, 0);

    const occupied = new Set<string>();

    // the attempt bound is what guarantees termination when few cells are free
    for (
        let attempt = 0;
        attempt < target * ATTEMPTS_PER_STAMP && d.stamps.length - start < target;
        attempt++
    ) {
        const x = Math.floor(rnd() * d.cols);

        const y = Math.floor(rnd() * d.rows);

        if (rnd() >= clump(x, y) ** 1.5) continue;

        let t = rnd() * total;

        const entry = b.pool.find((e) => (t -= e.weight) < 0) ?? b.pool[0];

        const def = stampDef(entry.stamp);

        if (!def) continue;

        const rot = ROTATIONS[Math.floor(rnd() * 4)];

        const flip = rnd() < 0.5;

        const keys = footprintKeys(def, x, y, rot);

        if (!fitsDraft(d, def, x, y, rot) ||
            keys.some((k) => d.keepClear.has(k) || occupied.has(k))
        )
            continue;

        d.stamps.push(makeStamp(def, x, y, { id: `gen-${d.stamps.length}`, rot, flip }));

        keys.forEach((k) => occupied.add(k));
    }
};
