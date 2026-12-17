import { describe, expect, it } from 'vitest';

import { paintDab, strokeDabs } from '@/lib/utils/terrain/mask/brush';
import { createMaskSet, readCoverage } from '@/lib/utils/terrain/mask/layers';

const dab = { x: 32, y: 32, radius: 10, softness: 0, strength: 1 };

describe('paintDab', () => {
    it('paints full center with softness 0', () => {
        const set = createMaskSet(64, 64, 1);

        paintDab(set, 0, dab, 'paint');
        expect(readCoverage(set, 0, 32, 32)).toBe(255);
        expect(readCoverage(set, 0, 32 + 9, 32)).toBe(255);
        expect(readCoverage(set, 0, 32 + 12, 32)).toBe(0);
    });

    it('falls off at the edge with softness 1', () => {
        const set = createMaskSet(64, 64, 1);

        paintDab(set, 0, { ...dab, softness: 1 }, 'paint');
        expect(readCoverage(set, 0, 32, 32)).toBe(255);

        const mid = readCoverage(set, 0, 32 + 5, 32);

        expect(mid).toBeGreaterThan(0);
        expect(mid).toBeLessThan(255);
        expect(readCoverage(set, 0, 32 + 9, 32)).toBeLessThan(mid);
    });

    it('leaves lower channels untouched', () => {
        const set = createMaskSet(64, 64, 6);

        paintDab(set, 5, dab, 'paint');
        expect(readCoverage(set, 5, 32, 32)).toBe(255);
        expect(readCoverage(set, 4, 32, 32)).toBe(0);
        expect(readCoverage(set, 1, 32, 32)).toBe(0);
        expect(set.data[0].every((v) => v === 0)).toBe(true);
    });

    it('painting lower z over higher makes lower dominant', () => {
        const set = createMaskSet(64, 64, 1);

        paintDab(set, 1, dab, 'paint');
        paintDab(set, 2, dab, 'paint');
        paintDab(set, 1, dab, 'paint');

        expect(readCoverage(set, 1, 32, 32)).toBe(255);
        expect(readCoverage(set, 2, 32, 32)).toBe(0);
        expect(readCoverage(set, 0, 32, 32)).toBe(0);
    });

    it('keeps the lower layer as underlay at soft edges', () => {
        const set = createMaskSet(64, 64, 1);

        paintDab(set, 0, dab, 'paint');
        paintDab(set, 1, { ...dab, softness: 1 }, 'paint');

        expect(readCoverage(set, 0, 32 + 5, 32)).toBe(255);
        expect(readCoverage(set, 1, 32 + 5, 32)).toBeGreaterThan(0);
    });

    it('clips at the canvas edge', () => {
        const set = createMaskSet(64, 64, 1);

        const rect = paintDab(set, 0, { ...dab, x: 0, y: 0 }, 'paint');

        expect(rect).toEqual({ x0: 0, y0: 0, x1: 11, y1: 11 });
    });

    it('returns null fully outside and does not throw on a huge radius', () => {
        const set = createMaskSet(64, 64, 1);

        expect(paintDab(set, 0, { ...dab, x: -100, y: -100 }, 'paint')).toBeNull();
        expect(() => paintDab(set, 0, { ...dab, radius: 5000 }, 'paint')).not.toThrow();
        expect(readCoverage(set, 0, 0, 0)).toBe(255);
    });

    it('erase floors at zero', () => {
        const set = createMaskSet(64, 64, 1);

        paintDab(set, 0, { ...dab, strength: 0.4 }, 'paint');
        paintDab(set, 0, dab, 'erase');
        expect(readCoverage(set, 0, 32, 32)).toBe(0);
    });
});

describe('strokeDabs', () => {
    it('steps evenly by radius * spacing', () => {
        const dabs = strokeDabs({ x: 0, y: 0 }, { x: 100, y: 0 }, { ...dab, radius: 10 }, 0.5);

        expect(dabs).toHaveLength(20);

        const gaps = dabs.slice(1).map((d, i) => d.x - dabs[i].x);

        gaps.forEach((g) => expect(g).toBeCloseTo(5));
        expect(dabs[dabs.length - 1].x).toBeCloseTo(100);
    });

    it('returns one dab for a zero-length stroke', () => {
        expect(strokeDabs({ x: 5, y: 5 }, { x: 5, y: 5 }, dab)).toHaveLength(1);
    });
});
