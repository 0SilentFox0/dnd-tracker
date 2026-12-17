import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { scatterStamps, stampDrawSize } from '@/lib/utils/terrain/stamps';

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
