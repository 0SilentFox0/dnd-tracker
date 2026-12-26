import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { mulberry32 } from '@/lib/utils/common/rng';
import { createStampIndex, scatterStamps, stampDrawSize } from '@/lib/utils/terrain/stamps';
import type { TerrainStamp } from '@/types/maps/terrain';

const base = {
    style: 'color' as const,
    type: 'forest',
    center: { x: 500, y: 500 },
    radius: 300,
    density: 0.6,
    existing: [],
    seed: 42,
    minGap: 0.8,
    size: { w: 1000, h: 800 },
};

describe('scatterStamps', () => {
    it('returns [] for an empty catalog', () => {
        expect(scatterStamps({ ...base, type: 'nonexistent' })).toEqual([]);
    });

    describe('with a catalog', () => {
        beforeEach(() => {
            STAMP_CATALOG.color.forest = {
                variants: ['a', 'b', 'c'],
                baseScale: 1,
                footprint: 0.04,
            };
        });

        afterEach(() => {
            delete STAMP_CATALOG.color.forest;
        });

        it('is deterministic by seed', () => {
            expect(scatterStamps(base)).toEqual(scatterStamps(base));
            expect(scatterStamps({ ...base, seed: 7 })).not.toEqual(scatterStamps(base));
        });

        it('a spray with an index of the map lands exactly where a look at every stamp puts it', () => {
            const rnd = mulberry32(3);

            const placed = Array.from({ length: 3000 }, (): TerrainStamp => ({ t: 'forest', v: 0, x: rnd() * 1000, y: rnd() * 800, s: 1, r: 0 }));

            const spray = { ...base, radius: 90, density: 1, minGap: 0.35 };

            const gap = 0.35 * 40;

            const index = createStampIndex(placed);

            const all = [...placed];

            let added = 0;

            for (let i = 0; i < 40; i++) {
                const at = { ...spray, center: { x: 20 + i * 24, y: 400 }, seed: 42 + i };

                const expected: TerrainStamp[] = [];

                // the rule itself, stamp by stamp: free candidates of an empty map, minus those too close to anything
                for (const s of scatterStamps({ ...at, minGap: 0, existing: [] }))
                    if (!all.concat(expected).some((o) => Math.hypot(o.x - s.x, o.y - s.y) < gap)) expected.push(s);

                const out = scatterStamps({ ...at, existing: index });

                expect(out).toEqual(expected);
                expect(scatterStamps({ ...at, existing: all })).toEqual(expected);

                all.push(...out);
                index.add(out);
                added += out.length;
            }

            expect(added).toBeGreaterThan(20);
        });

        it('a spray looks at the stamps around it, not at the whole map', () => {
            let looks = 0;

            const placed = Array.from({ length: 3000 }, (_, i) => {
                const s: TerrainStamp = { t: 'forest', v: 0, x: (i % 60) * 200, y: Math.floor(i / 60) * 200, s: 1, r: 0 };

                return Object.defineProperty(s, 'y', { enumerable: true, get: () => (looks++, Math.floor(i / 60) * 200) });
            });

            const index = createStampIndex(placed);

            scatterStamps({ ...base, existing: index });
            looks = 0;
            scatterStamps({ ...base, seed: 5, existing: index });

            expect(looks).toBeLessThan(300);
        });

        it('respects minGap among new and existing stamps, within jitter ranges', () => {
            const existing = [{ t: 'forest', v: 0, x: 500, y: 500, s: 1, r: 0 }];

            const out = scatterStamps({ ...base, existing });

            expect(out.length).toBeGreaterThan(5);

            const all = [...existing, ...out];

            for (let i = 0; i < all.length; i++) {
                for (let j = i + 1; j < all.length; j++) {
                    expect(
                        Math.hypot(all[i].x - all[j].x, all[i].y - all[j].y),
                    ).toBeGreaterThanOrEqual(0.8 * 40);
                }
            }

            for (const s of out) {
                expect(s.v).toBeGreaterThanOrEqual(0);
                expect(s.v).toBeLessThan(3);
                expect(s.s).toBeGreaterThanOrEqual(0.8);
                expect(s.s).toBeLessThanOrEqual(1.2);
                expect(Math.abs(s.hue ?? 0)).toBeLessThanOrEqual(8);
            }
        });
    });
});

describe('stampDrawSize', () => {
    it('scales with the scene long side relative to the reference', () => {
        expect(stampDrawSize({ w: 100, h: 50 }, 0.5, { w: 2048, h: 1000 })).toEqual({ w: 50, h: 25 });
        expect(stampDrawSize({ w: 100, h: 50 }, 0.5, { w: 4096, h: 1000 })).toEqual({ w: 100, h: 50 });
        expect(stampDrawSize({ w: 100, h: 50 }, 0.5, { w: 512, h: 400 })).toEqual({ w: 12.5, h: 6.25 });
    });
});
