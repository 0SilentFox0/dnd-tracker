import { describe, expect, it } from 'vitest';

import { generateWorld, randomWorldParams } from '@/lib/utils/terrain/generate/world';

const size = { w: 800, h: 500 };

describe('world generator determinism', () => {
    it('same seed gives byte-identical masks and scene', () => {
        const a = generateWorld({ seed: 42, size, style: 'color' });

        const b = generateWorld({ seed: 42, size, style: 'color' });

        a.masks.data.forEach((d, i) => expect(Buffer.compare(Buffer.from(d), Buffer.from(b.masks.data[i]))).toBe(0));
        expect(a.scene).toEqual(b.scene);
    });

    it('stays within 16 materials and the mask aspect', () => {
        const { scene, masks } = generateWorld({ seed: 3, size, style: 'ink' });

        expect(scene.materials.length).toBeLessThanOrEqual(16);
        expect(masks.data).toHaveLength(Math.ceil(scene.materials.length / 4));
        expect(Math.abs(masks.w / masks.h - size.w / size.h)).toBeLessThan(0.01);
    });

    it('randomWorldParams stays within documented ranges', () => {
        for (let s = 0; s < 200; s++) {
            const p = randomWorldParams(s);

            expect(p.landFraction).toBeGreaterThanOrEqual(0.25);
            expect(p.landFraction).toBeLessThanOrEqual(0.7);
            expect(p.octaves).toBeGreaterThanOrEqual(3);
            expect(p.octaves).toBeLessThanOrEqual(7);
            expect(p.rivers).toBeGreaterThanOrEqual(3);
            expect(p.rivers).toBeLessThanOrEqual(30);
            expect(p.persistence).toBeGreaterThanOrEqual(0.4);
            expect(p.persistence).toBeLessThanOrEqual(0.65);
        }
    });

    it('generates 1024 x 1024 in under 3 s', () => {
        const t0 = performance.now();

        generateWorld({ seed: 11, size: { w: 1024, h: 1024 }, style: 'color' });

        expect(performance.now() - t0).toBeLessThan(3000);
    });
});
