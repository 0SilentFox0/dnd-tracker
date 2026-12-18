import { describe, expect, it } from 'vitest';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { paintWorldTargets, worldDab, worldStrokeDabs } from '@/lib/utils/terrain/world/brush';

const at = (set: ReturnType<typeof createMaskSet>, x: number, y: number, ch: number) =>
    set.data[0][(y * set.w + x) * 4 + ch];

describe('worldDab', () => {
    const slot = worldSlot('forest');

    it('paints the radial profile into one channel only', () => {
        const set = createMaskSet(32, 32, 3);

        worldDab(set, slot, { x: 16, y: 16, r: 8 }, { white: true, alpha: 1 });
        expect(at(set, 16, 16, slot.channel)).toBe(255);
        expect(at(set, 24, 16, slot.channel)).toBe(0);
        expect(at(set, 16, 8, slot.channel)).toBe(0);

        const shifted = createMaskSet(32, 32, 3);

        worldDab(shifted, slot, { x: 16.2, y: 16, r: 8 }, { white: true, alpha: 1 });
        expect(Math.abs(at(shifted, 21, 16, slot.channel) - 204)).toBeLessThanOrEqual(2);

        for (let c = 0; c < 4; c++) {
            if (c !== slot.channel) {
                expect(at(set, 16, 16, c)).toBe(0);
            }
        }
    });

    it('composites source-over, not additive', () => {
        const set = createMaskSet(32, 32, 3);

        const d = { x: 16, y: 16, r: 8 };

        worldDab(set, slot, d, { white: true, alpha: 0.5 });
        expect(Math.abs(at(set, 16, 16, slot.channel) - 128)).toBeLessThanOrEqual(1);
        worldDab(set, slot, d, { white: true, alpha: 0.5 });
        expect(Math.abs(at(set, 16, 16, slot.channel) - 191)).toBeLessThanOrEqual(1);
    });

    it('erases towards black', () => {
        const set = createMaskSet(32, 32, 3);

        set.data[0][(16 * 32 + 16) * 4 + slot.channel] = 255;
        worldDab(set, slot, { x: 16, y: 16, r: 8 }, { white: false, alpha: 0.9 });
        expect(Math.abs(at(set, 16, 16, slot.channel) - 26)).toBeLessThanOrEqual(1);
    });

    it('clips at the mask edges without throwing', () => {
        const set = createMaskSet(32, 24, 3);

        const p = { white: true, alpha: 1 };

        const len = set.data[0].length;

        const a = worldDab(set, slot, { x: -5, y: -5, r: 8 }, p);

        const b = worldDab(set, slot, { x: 35, y: 12, r: 8 }, p);

        const c = worldDab(set, slot, { x: -50, y: 12, r: 8 }, p);

        for (const r of [a, b]) {
            expect(r).not.toBeNull();
            expect(r!.x0).toBeGreaterThanOrEqual(0);
            expect(r!.y0).toBeGreaterThanOrEqual(0);
            expect(r!.x1).toBeLessThanOrEqual(32);
            expect(r!.y1).toBeLessThanOrEqual(24);
        }

        expect(c).toBeNull();
        expect(set.data[0].length).toBe(len);
    });
});

describe('worldDab clip', () => {
    const ground = worldSlot('desert');

    const land = worldSlot('land');

    const dab = { x: 16, y: 16, r: 8 };

    const fillLand = (set: ReturnType<typeof createMaskSet>, test: (x: number) => number) => {
        for (let y = 0; y < set.h; y++) {
            for (let x = 0; x < set.w; x++) set.data[land.mask][(y * set.w + x) * 4 + land.channel] = test(x);
        }
    };

    it('leaves the target untouched over sea and paints normally over land', () => {
        const sea = createMaskSet(32, 32, 4);

        worldDab(sea, ground, dab, { white: true, alpha: 1, clip: { slot: land } });
        expect(at(sea, 16, 16, ground.channel)).toBe(0);

        const dry = createMaskSet(32, 32, 4);

        fillLand(dry, () => 255);
        worldDab(dry, ground, dab, { white: true, alpha: 1, clip: { slot: land } });
        expect(at(dry, 16, 16, ground.channel)).toBe(255);
    });

    it('scales alpha by half coverage and inverts for sea-only paint', () => {
        const half = createMaskSet(32, 32, 4);

        fillLand(half, () => 128);
        worldDab(half, ground, dab, { white: true, alpha: 1, clip: { slot: land } });
        expect(Math.abs(at(half, 16, 16, ground.channel) - 128)).toBeLessThanOrEqual(1);

        const shore = createMaskSet(32, 32, 4);

        fillLand(shore, (x) => (x < 16 ? 255 : 0));

        const water = worldSlot('shallow');

        worldDab(shore, water, dab, { white: true, alpha: 1, clip: { slot: land, invert: true } });
        expect(shore.data[water.mask][(16 * 32 + 10) * 4 + water.channel]).toBe(0);
        expect(shore.data[water.mask][(16 * 32 + 18) * 4 + water.channel]).toBeGreaterThan(0);
    });

    it('writes several targets with one set of dabs', () => {
        const set = createMaskSet(32, 32, 4);

        paintWorldTargets(
            set,
            [
                { channel: 'forest', white: true, alpha: 1 },
                { channel: 'mount', white: true, alpha: 1 },
            ],
            [dab]
        );
        expect(at(set, 16, 16, worldSlot('forest').channel)).toBe(255);
        expect(at(set, 16, 16, worldSlot('mount').channel)).toBe(255);
    });
});

describe('worldStrokeDabs', () => {
    it('spaces dabs by r/4 excluding the start', () => {
        const dabs = worldStrokeDabs({ x: 0, y: 0 }, { x: 10, y: 0 }, 8);

        expect(dabs.map((d) => d.x)).toEqual([2, 4, 6, 8, 10]);
    });

    it('uses a unit step for small radii and nothing for short moves', () => {
        expect(worldStrokeDabs({ x: 0, y: 0 }, { x: 3, y: 0 }, 1).map((d) => d.x)).toEqual([1, 2, 3]);
        expect(worldStrokeDabs({ x: 0, y: 0 }, { x: 1, y: 0 }, 8)).toEqual([]);
    });
});
