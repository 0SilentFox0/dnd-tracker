import { describe, expect, it } from 'vitest';

import { conflicts, outOfBounds } from './helpers';

import { generateLocation, type LocationKind } from '@/lib/utils/terrain/generate/location';

const at = (kind: LocationKind, seed: number, w: number, h: number) =>
    generateLocation({ seed, size: { w, h }, style: 'color', kind });

describe('generateLocation scales with the scene size', () => {
    it.each(['village', 'town', 'city'] as LocationKind[])(
        '%s: 4096 px yields the same layout as 1024 px, scaled 4x',
        (kind) => {
            for (const seed of [1, 2, 3]) {
                const small = at(kind, seed, 1024, 768).scene;

                const big = at(kind, seed, 4096, 3072).scene;

                expect(big.buildings?.length).toBe(small.buildings?.length);
                expect(big.size).toEqual({ w: 4096, h: 3072 });

                const [a, b] = [small.buildings?.[0], big.buildings?.[0]];

                expect(b?.w).toBeCloseTo((a?.w ?? 0) * 4, 6);
                expect(b?.x).toBeCloseTo((a?.x ?? 0) * 4, 6);
                expect(big.paths[0].w).toBeCloseTo(small.paths[0].w * 4, 6);
            }
        }
    );

    it('keeps buildings collision-free and in bounds at the production size', () => {
        for (const kind of ['village', 'city'] as LocationKind[]) {
            const { scene, masks } = at(kind, 7, 4096, 2731);

            expect(scene.buildings?.length).toBeGreaterThan(10);
            expect(outOfBounds(scene)).toEqual([]);
            expect(conflicts(scene, masks)).toEqual([]);
        }
    });

    it('generates a capital at 4096 px in under 3 s', () => {
        const t0 = performance.now();

        const { scene } = at('capital', 3, 4096, 2731);

        expect(performance.now() - t0).toBeLessThan(3000);
        expect(scene.buildings?.length).toBeGreaterThan(100);
    });
});
