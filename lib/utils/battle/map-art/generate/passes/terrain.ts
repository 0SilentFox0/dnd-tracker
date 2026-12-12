import { floorCodes } from '../floor-codes';
import { makeNoise } from '../noise';
import type { Pass } from './pass';

import { seedFrom } from '@/lib/utils/common/rng';

// rank transform: raw value noise is bell-shaped, ranks are uniform so weights hold exactly
function ranks(values: number[]): number[] {
    const order = values
        .map((_, i) => i)
        .sort((a, b) => values[a] - values[b] || a - b);

    const out = new Array<number>(values.length);

    order.forEach((idx, r) => {
        out[idx] = r / values.length;
    });

    return out;
}

export const terrainPass: Pass = (d, _p, b, rnd) => {
    const families = noiseField(d, seedFrom(rnd));

    const variants = noiseField(d, seedFrom(rnd));

    const total = b.ground.reduce((sum, g) => sum + g.weight, 0);

    const codes = b.ground.map((g) => floorCodes(g.family));

    for (let i = 0; i < d.floor.length; i++) {
        let t = families[i] * total;

        let gi = 0;

        while (gi < b.ground.length - 1 && t >= b.ground[gi].weight) {
            t -= b.ground[gi].weight;
            gi++;
        }

        const list = codes[gi];

        d.floor[i] = list[Math.floor(variants[i] * list.length)];
    }
};

function noiseField(d: { cols: number; rows: number }, seed: number): number[] {
    const noise = makeNoise(seed);

    const raw: number[] = [];

    for (let y = 0; y < d.rows; y++)
        for (let x = 0; x < d.cols; x++) raw.push(noise(x, y));

    return ranks(raw);
}
