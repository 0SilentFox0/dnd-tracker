import { describe, expect, it } from 'vitest';

import { conflicts, outOfBounds } from './helpers';

import { TERRAIN_LIMITS } from '@/lib/schemas/terrain';
import { generateLocation, type LocationKind, randomLocationParams } from '@/lib/utils/terrain/generate/location';
import { migrateTerrainScene } from '@/lib/utils/terrain/scene';

const gen = (seed: number, kind: LocationKind, size = { w: 1600, h: 1100 }, tweak = {}) =>
    generateLocation({ seed, size, style: 'color', kind, params: { ...randomLocationParams(seed, kind), ...tweak } });

describe('generateLocation constraints', () => {
    it.each(['hamlet', 'village', 'town', 'city'] as LocationKind[])('%s: no building collides', (kind) => {
        for (const seed of [1, 2, 3, 4, 5]) {
            const { scene, masks } = gen(seed, kind);

            expect(scene.buildings?.length).toBeGreaterThan(0);
            expect(conflicts(scene, masks), `seed ${seed}`).toEqual([]);
        }
    });

    it('produces schema-valid scenes with walls and rivers', () => {
        for (const seed of [1, 2, 3]) {
            const { scene } = gen(seed, 'city', undefined, { wall: true, river: true });

            expect(() => migrateTerrainScene(scene)).not.toThrow();
            expect(scene.paths.some((p) => p.kind === 'wall')).toBe(true);
        }
    });

    it('generates no docks without water', () => {
        for (const seed of [1, 2, 3, 4, 5, 6]) {
            const { scene } = gen(seed, 'town', undefined, { coast: null, river: false });

            expect(scene.buildings?.filter((b) => b.kind === 'dock')).toHaveLength(0);
        }
    });

    it('generates docks on a coast', () => {
        const total = [1, 2, 3, 4, 5, 6].reduce(
            (n, seed) => n + (gen(seed, 'city', undefined, { coast: 's' }).scene.buildings?.filter((b) => b.kind === 'dock').length ?? 0),
            0
        );

        expect(total).toBeGreaterThan(0);
    });

    it.each(['village', 'town', 'city'] as LocationKind[])('%s on a 1:3 valley stays inside the scene', (kind) => {
        for (const seed of [1, 2, 3, 4]) {
            const { scene, masks } = gen(seed, kind, { w: 600, h: 1800 });

            expect(scene.buildings?.length).toBeGreaterThan(0);
            expect(outOfBounds(scene)).toEqual([]);
            expect(conflicts(scene, masks)).toEqual([]);

            for (const p of scene.paths) {
                if (p.kind === 'river') continue;

                expect(p.pts.every(([x, y]) => x >= 0 && y >= 0 && x <= 600 && y <= 1800)).toBe(true);
            }
        }
    });

    it('a capital stays within limits and generates in under 3 s', () => {
        const started = performance.now();

        const { scene, masks } = gen(7, 'capital', { w: 3072, h: 2304 });

        const ms = performance.now() - started;

        expect(scene.buildings?.length).toBeGreaterThan(100);
        expect(scene.buildings?.length).toBeLessThanOrEqual(1500);
        expect(scene.paths.length).toBeLessThanOrEqual(TERRAIN_LIMITS.paths);
        expect(ms).toBeLessThan(3000);
        expect(conflicts(scene, masks)).toEqual([]);
    });
});
