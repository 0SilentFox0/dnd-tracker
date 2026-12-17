import type { BiomeDef } from '../biomes';
import type { GenDraft } from '../draft';
import { floorCodes } from '../floor-codes';
import { makeNoise } from '../noise';
import type { GenVariety } from '../types';
import type { Pass } from './pass';

import { clamp } from '@/lib/utils/common/clamp';
import type { Rng } from '@/lib/utils/common/rng';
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

const CENTER = 0.5;

const SPREAD = 0.066;

// raw value noise is roughly bell-shaped around 0.5, so a share maps to a logit-spaced cut
const cutFor = (cumulative: number): number =>
    CENTER + SPREAD * Math.log(cumulative / (1 - cumulative));

const unit = (v: number): number => clamp((v - 0.35) / 0.3, 0, 0.999);

function varietyPass(d: GenDraft, variety: GenVariety, b: BiomeDef, rnd: Rng): void {
    const noise = makeNoise(seedFrom(rnd), variety.octaves);

    const variantNoise = makeNoise(seedFrom(rnd), variety.octaves);

    const cuts: number[] = [];

    let sum = 0;

    for (const share of variety.shares.slice(0, -1)) {
        sum += share;
        cuts.push(cutFor(clamp(sum, 0.02, 0.98)));
    }

    const codes = b.ground.map((g) => floorCodes(g.family));

    for (let y = 0; y < d.rows; y++)
        for (let x = 0; x < d.cols; x++) {
            const v = noise(x, y);

            let gi = cuts.findIndex((c) => v < c);

            if (gi < 0) gi = codes.length - 1;

            const list = codes[gi];

            d.floor[y * d.cols + x] = list[Math.floor(unit(variantNoise(x, y)) * list.length)];
        }
}

export const terrainPass: Pass = (d, p, b, rnd) => {
    if (p.variety && p.variety.shares.length === b.ground.length) {
        varietyPass(d, p.variety, b, rnd);

        return;
    }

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
