import { describe, expect, it } from 'vitest';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { worldBrushTarget, worldDab, worldStrokeDabs } from '@/lib/utils/terrain/world/brush';

const at = (set: ReturnType<typeof createMaskSet>, x: number, y: number, ch: number) =>
    set.data[0][(y * set.w + x) * 4 + ch];

describe('worldBrushTarget', () => {
    it('maps sea to the land channel with inverted colour', () => {
        const t = worldBrushTarget('sea', false);

        expect(t.channel).toBe('land');
        expect(t.white).toBe(false);
        expect(t.alpha(0.3)).toBe(0.9);
        expect(worldBrushTarget('sea', true).white).toBe(true);
    });

    it('scales biome alpha by density', () => {
        expect(worldBrushTarget('forest', false).alpha(0.7)).toBeCloseTo(0.42);
        expect(worldBrushTarget('land', false).alpha(0.1)).toBe(0.9);
    });
});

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
