import { describe, expect, it } from 'vitest';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { generateWorld, generateWorldDetail, randomWorldParams } from '@/lib/utils/terrain/generate/world';
import { landmassStats } from '@/lib/utils/terrain/generate/world/metrics';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';

const size = { w: 960, h: 640 };

function coverage(masks: MaskSet) {
    const at = (c: Parameters<typeof worldSlot>[0], i: number) => {
        const s = worldSlot(c);

        return masks.data[s.mask][i * 4 + s.channel];
    };

    let land = 0;

    let mount = 0;

    let forest = 0;

    let desert = 0;

    for (let i = 0; i < masks.w * masks.h; i++) {
        if (at('land', i) < 128) continue;

        land++;

        if (at('mount', i) >= 128) mount++;

        if (at('forest', i) >= 128 || at('jungle', i) >= 128) forest++;

        if (at('desert', i) >= 128) desert++;
    }

    return { mount: mount / land, forest: forest / land, desert: desert / land };
}

const detailCache = new Map<string, ReturnType<typeof generateWorldDetail>>();

const detailAt = (seed: number, worldScale: number) => {
    const key = `${seed}:${worldScale}`;

    let d = detailCache.get(key);

    if (!d) detailCache.set(key, (d = generateWorldDetail({ seed, size, style: 'color', params: randomWorldParams(seed), extra: { worldScale } })));

    return d;
};

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// Each case generates 10 maps (~0.35 s each, measured alone), so it exceeds the 5 s default under CPU load.
const CALIBRATION_TIMEOUT = 30_000;

describe('world generator scale', () => {
    it('is deterministic with a scale and records it on the scene', () => {
        const a = generateWorld({ seed: 42, size, style: 'color', extra: { worldScale: 3 } });

        const b = generateWorld({ seed: 42, size, style: 'color', extra: { worldScale: 3 } });

        a.masks.data.forEach((d, i) => expect(Buffer.compare(Buffer.from(d), Buffer.from(b.masks.data[i]))).toBe(0));
        expect(a.scene).toEqual(b.scene);
        expect(a.scene.worldScale).toBe(3);
    });

    it('keeps scale 1 implicit and ignores invalid values', () => {
        expect(generateWorld({ seed: 7, size, style: 'color' }).scene.worldScale).toBeUndefined();
        expect(generateWorld({ seed: 7, size, style: 'color', extra: { worldScale: 9 } }).scene.worldScale).toBeUndefined();
    });

    it('changes the map with the scale', () => {
        const a = generateWorld({ seed: 5, size, style: 'color' });

        const b = generateWorld({ seed: 5, size, style: 'color', extra: { worldScale: 4 } });

        expect(Buffer.compare(Buffer.from(a.masks.data[0]), Buffer.from(b.masks.data[0]))).not.toBe(0);
    });

    it.each([1, 3])('keeps biome balance in range at scale x%i over 10 seeds', (worldScale) => {
        const runs = Array.from({ length: 10 }, (_, i) => {
            const seed = (i + 1) * 7919;

            return coverage(detailAt(seed, worldScale).masks);
        });

        const mount = mean(runs.map((r) => r.mount));

        const forest = mean(runs.map((r) => r.forest));

        const desert = mean(runs.map((r) => r.desert));

        expect(mount).toBeGreaterThanOrEqual(0.1);
        expect(mount).toBeLessThanOrEqual(0.18);
        expect(forest).toBeGreaterThanOrEqual(0.25);
        expect(forest).toBeLessThanOrEqual(0.4);
        expect(desert).toBeLessThanOrEqual(0.2);
        expect(Math.max(...runs.map((r) => r.mount))).toBeLessThan(0.3);
        expect(Math.max(...runs.map((r) => r.desert))).toBeLessThan(0.3);
    }, CALIBRATION_TIMEOUT);

    describe('landmass shapes per scale over 10 seeds', () => {
        const stats = (worldScale: number) =>
            Array.from({ length: 10 }, (_, i) => {
                const seed = (i + 1) * 7919;

                return landmassStats(detailAt(seed, worldScale).masks);
            });

        it('x1 has one main landmass of 35-55 %', () => {
            for (const s of stats(1)) {
                expect(s.sizes[0]).toBeGreaterThanOrEqual(0.35);
                expect(s.sizes[0]).toBeLessThanOrEqual(0.55);
                expect(s.sizes.slice(1).every((x) => x < 0.1)).toBe(true);
            }
        }, CALIBRATION_TIMEOUT);

        it('x2 has a 30-45 % continent plus islands', () => {
            for (const s of stats(2)) {
                expect(s.sizes[0]).toBeGreaterThanOrEqual(0.3);
                expect(s.sizes[0]).toBeLessThanOrEqual(0.45);
            }
        }, CALIBRATION_TIMEOUT);

        it('x3 has big continents and 35-50 % land', () => {
            for (const s of stats(3)) {
                expect(s.sizes[0]).toBeGreaterThanOrEqual(0.2);
                expect(s.total).toBeGreaterThanOrEqual(0.35);
                expect(s.total).toBeLessThanOrEqual(0.5);
            }
        }, CALIBRATION_TIMEOUT);

        it('x4 has 3-5 continents of at least 5 % and 30-45 % land', () => {
            const all = stats(4);

            for (const s of all) {
                expect(s.total).toBeGreaterThanOrEqual(0.3);
                expect(s.total).toBeLessThanOrEqual(0.45);
            }

            const ok = all.filter((s) => {
                const big = s.sizes.filter((x) => x >= 0.05).length;

                return big >= 3 && big <= 5;
            });

            expect(ok.length).toBeGreaterThanOrEqual(8);
        }, CALIBRATION_TIMEOUT);
    });
});
