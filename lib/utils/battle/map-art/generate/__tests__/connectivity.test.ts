import { describe, expect, it } from 'vitest';

import { createDraft, type GenDraft } from '../draft';
import { connectivityPass, passableComponents } from '../passes/connectivity';
import { scatterPass } from '../passes/scatter';
import { terrainPass } from '../passes/terrain';
import { waterRoadPass } from '../passes/water-road';
import { makeStamp } from '../place';
import { type GenBiome, type GenDensity } from '../types';
import { biomeOf, draftOf, params, rngFor } from './helpers';

import { stampDef } from '@/lib/constants/map-art/stamps';
import { stampCells } from '@/lib/utils/battle/map-art/stamp-cells';

const boulder = stampDef('boulder');

if (!boulder) throw new Error('boulder missing from the catalog');

const dimsOf = (d: GenDraft) => ({ cols: d.cols, rows: d.rows, gridType: 'square' as const });

const components = (d: GenDraft) =>
    passableComponents(d, stampCells(d.stamps, dimsOf(d)).blocked);

const withBoulders = (size: number, cells: [number, number][]): GenDraft => {
    const d = createDraft({ cols: size, rows: size });

    d.stamps = cells.map(([x, y], i) =>
        makeStamp(boulder, x, y, { id: `t-${i}`, rot: 0, flip: false })
    );

    return d;
};

const ring = (cx: number, cy: number, from: number, to: number): [number, number][] => {
    const out: [number, number][] = [];

    for (let y = cy - to; y <= cy + to; y++)
        for (let x = cx - to; x <= cx + to; x++) {
            const r = Math.max(Math.abs(x - cx), Math.abs(y - cy));

            if (r >= from && r <= to) out.push([x, y]);
        }

    return out;
};

const run = (d: GenDraft) => {
    const p = params();

    connectivityPass(d, p, biomeOf(p), rngFor(p));
};

describe('connectivityPass', () => {
    it('opens a pocket walled by a one-thick ring', () => {
        const d = withBoulders(11, ring(5, 5, 1, 1));

        expect(components(d)).toHaveLength(2);

        const before = d.stamps.length;

        run(d);

        expect(components(d)).toHaveLength(1);
        expect(d.stamps.length).toBeLessThan(before);
    });

    it('opens a pocket walled by a two-thick ring', () => {
        const d = withBoulders(11, ring(5, 5, 1, 2));

        run(d);

        expect(components(d)).toHaveLength(1);
    });

    it('keeps stamps that separate nothing', () => {
        const d = withBoulders(10, [[2, 2], [7, 7]]);

        run(d);

        expect(d.stamps).toHaveLength(2);
    });

    it('leaves an empty draft untouched', () => {
        const d = draftOf(10, 10);

        run(d);

        expect(d.stamps).toEqual([]);
    });
});

const BIOMES: GenBiome[] = ['forest', 'meadow', 'swamp', 'snow'];

const DENSITIES: GenDensity[] = ['sparse', 'normal', 'dense'];

describe('connectivity after the whole terrain pipeline', () => {
    it.each(BIOMES.flatMap((b) => DENSITIES.map((n) => [b, n] as const)))(
        '%s/%s ends with one passable region and never adds stamps',
        (biome, density) => {
            for (let seed = 1; seed <= 25; seed++) {
                const p = params({ biome, density, seed, water: seed % 2 === 0, road: seed % 3 === 0 });

                const d = draftOf(24, 24);

                const rnd = rngFor(p);

                const b = biomeOf(p);

                terrainPass(d, p, b, rnd);
                waterRoadPass(d, p, b, rnd);
                scatterPass(d, p, b, rnd);

                const before = new Set(d.stamps.map((s) => s.id));

                connectivityPass(d, p, b, rnd);

                expect(components(d), `${biome}/${density}/${seed}`).toHaveLength(1);
                expect(d.stamps.every((s) => before.has(s.id))).toBe(true);
            }
        }
    );

    it('keeps most of a dense forest', () => {
        let kept = 0;

        let total = 0;

        for (let seed = 1; seed <= 25; seed++) {
            const p = params({ biome: 'forest', density: 'dense', seed });

            const d = draftOf(24, 24);

            const rnd = rngFor(p);

            scatterPass(d, p, biomeOf(p), rnd);
            total += d.stamps.length;
            connectivityPass(d, p, biomeOf(p), rnd);
            kept += d.stamps.length;
        }

        expect(kept / total).toBeGreaterThan(0.4);
    });
});
