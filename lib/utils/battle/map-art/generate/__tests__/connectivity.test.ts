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
import { roomPerimeter } from '@/lib/utils/battle/map-art/room';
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

describe('walls and doors', () => {
    const roomDraft = () => {
        const d = draftOf(8, 8);

        const { edges } = roomPerimeter(dimsOf(d), { x: 2, y: 2 }, { x: 4, y: 3 });

        edges.forEach((e) => (d.walls[e] = 'wood'));

        return { d, edges };
    };

    it('splits a walled room from the outside', () => {
        expect(passableComponents(roomDraft().d, new Set())).toHaveLength(2);
    });

    it('treats a door edge as passable', () => {
        const { d, edges } = roomDraft();

        d.openings[edges[0]] = { kind: 'door', material: 'wood' };

        expect(passableComponents(d, new Set())).toHaveLength(1);
    });

    it('keeps a window closed', () => {
        const { d, edges } = roomDraft();

        d.openings[edges[0]] = { kind: 'window', material: 'window' };

        expect(passableComponents(d, new Set())).toHaveLength(2);
    });

    it('fixes a boulder pocket without touching walls or doors', () => {
        const { d, edges } = roomDraft();

        d.openings[edges[0]] = { kind: 'door', material: 'wood' };

        const walls = { ...d.walls };

        const openings = { ...d.openings };

        d.stamps = withBoulders(8, ring(6, 6, 1, 1)).stamps.filter((s) => s.x > 0);

        run(d);

        expect(components(d)).toHaveLength(1);
        expect(d.walls).toEqual(walls);
        expect(d.openings).toEqual(openings);
    });
});

describe('tier 1 keeps redundant bridging stamps', () => {
    it('frees only what is needed from a one-thick wall', () => {
        const d = withBoulders(12, []);

        d.rows = 3;
        d.floor = new Uint16Array(36);
        d.stamps = [0, 1, 2].map((y, i) => makeStamp(boulder, 6, y, { id: `w-${i}`, rot: 0, flip: false }));

        expect(components(d)).toHaveLength(2);

        run(d);

        expect(components(d)).toHaveLength(1);
        expect(d.stamps.length).toBeGreaterThanOrEqual(2);
    });

    it('keeps a fair share of a dense forest on thin maps', () => {
        for (const [cols, rows] of [[60, 4], [4, 60]] as const) {
            let kept = 0;

            let total = 0;

            for (let seed = 1; seed <= 10; seed++) {
                const p = params({ biome: 'forest', density: 'dense', seed });

                const d = draftOf(cols, rows);

                const rnd = rngFor(p);

                scatterPass(d, p, biomeOf(p), rnd);
                total += d.stamps.length;
                connectivityPass(d, p, biomeOf(p), rnd);
                kept += d.stamps.length;

                expect(components(d)).toHaveLength(1);
            }

            expect(kept / total, `${cols}x${rows}`).toBeGreaterThan(0.3);
        }
    });
});

describe('keep priority', () => {
    it('frees the stamp with the lower keep priority first', () => {
        const d = withBoulders(3, []);

        d.rows = 3;
        d.floor = new Uint16Array(9);
        d.stamps = [0, 1, 2].map((y, i) => makeStamp(boulder, 1, y, { id: `k-${i}`, rot: 0, flip: false }));
        d.keep.set('k-0', 2);
        d.keep.set('k-1', 2);

        run(d);

        expect(components(d)).toHaveLength(1);
        expect(d.stamps.map((x) => x.id)).toEqual(['k-0', 'k-1']);
    });
});
