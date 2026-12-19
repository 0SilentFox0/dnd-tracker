import { describe, expect, it } from 'vitest';

import { generateWorldDetail } from '@/lib/utils/terrain/generate/world';
import { SEA_LEVEL } from '@/lib/utils/terrain/generate/world/heightmap';
import { isLakeCell } from '@/lib/utils/terrain/generate/world/rivers';

const SIZE = { w: 600, h: 400 };

const cache = new Map<number, ReturnType<typeof generateWorldDetail>>();

const detailOf = (seed: number) => {
    let d = cache.get(seed);

    if (!d) cache.set(seed, (d = generateWorldDetail({ seed, size: SIZE, style: 'color', params: undefined })));

    return d;
};

// Multi-seed generation runs 2-3 s alone (measured), which exceeds the 5 s default once CPU is shared.
const GENERATION_TIMEOUT = 20_000;

describe('world rivers', () => {
    it('every river ends in water or another river and never climbs', () => {
        let total = 0;

        for (let seed = 1; seed <= 6; seed++) {
            const d = detailOf(seed);

            const owner = new Map<number, number>();

            d.rivers.forEach((r, ri) => r.cells.forEach((c) => !owner.has(c) && owner.set(c, ri)));

            d.rivers.forEach((river, ri) => {
                total++;

                const heights = river.cells.map((c) => d.hydrology.fill[c]);

                for (let i = 1; i < heights.length; i++) expect(heights[i]).toBeLessThanOrEqual(heights[i - 1]);

                const end = river.cells[river.cells.length - 1];

                const inWater = d.heights[end] <= SEA_LEVEL || isLakeCell(d.hydrology, end);

                const merges = (owner.get(end) ?? ri) !== ri;

                expect(inWater || merges).toBe(true);
            });
        }

        expect(total).toBeGreaterThan(10);
    }, GENERATION_TIMEOUT);

    it('river count respects params', () => {
        const d = generateWorldDetail({
            seed: 5,
            size: { w: 600, h: 400 },
            style: 'color',
            params: { ...generateWorldDetail({ seed: 5, size: { w: 64, h: 64 }, style: 'color' }).params, rivers: 3 },
        });

        expect(d.rivers.length).toBeLessThanOrEqual(3);
    }, GENERATION_TIMEOUT);

    it('river widths never narrow downstream and at least double on long rivers', () => {
        let long = 0;

        for (let seed = 1; seed <= 6; seed++) {
            const d = detailOf(seed);

            d.scene.paths.forEach((path) => {
                const ws = path.ws as number[];

                expect(ws).toHaveLength(path.pts.length);

                for (let i = 1; i < ws.length; i++) expect(ws[i]).toBeGreaterThanOrEqual(ws[i - 1]);

                if (ws.length >= 20) {
                    long++;
                    expect(ws[ws.length - 1]).toBeGreaterThanOrEqual(ws[0] * 2);
                }
            });
        }

        expect(long).toBeGreaterThan(0);
    }, GENERATION_TIMEOUT);
});
