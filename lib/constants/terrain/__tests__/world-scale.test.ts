import { describe, expect, it } from 'vitest';

import { refScale, refScaleOf, WORLD_REF_EDGE, worldScaleOf } from '@/lib/constants/terrain/world-channels';
import { terrainSceneSchema } from '@/lib/schemas/maps/terrain';
import { landSigma } from '@/lib/utils/terrain/world/blur';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

const size = { w: 3072, h: 2048 };

describe('world scale', () => {
    it('multiplies the reference edge', () => {
        expect(refScale(size)).toBe(WORLD_REF_EDGE / 3072);
        expect(refScale(size, 3)).toBeCloseTo((WORLD_REF_EDGE * 3) / 3072);
        expect(refScaleOf({ size, worldScale: 4 })).toBeCloseTo((WORLD_REF_EDGE * 4) / 3072);
        expect(refScaleOf({ size })).toBe(refScale(size));
    });

    it('treats a missing or unknown scale as 1', () => {
        expect(worldScaleOf({})).toBe(1);
        expect(worldScaleOf({ worldScale: 9 })).toBe(1);
        expect(worldScaleOf({ worldScale: 3 })).toBe(3);
    });

    it('divides the land blur by sqrt(scale) with a floor', () => {
        const set = { w: 1024, h: 1024 };

        expect(landSigma(32, set, 4)).toBeCloseTo(landSigma(32, set, 1) / 2);
        expect(landSigma(1, set, 4)).toBe(0.75);
    });

    it('validates worldScale in the scene schema', () => {
        const scene = emptyWorldScene({ w: 1536, h: 1024 }, 'color', 1);

        expect(terrainSceneSchema.safeParse(scene).success).toBe(true);

        for (const worldScale of [1, 2, 3, 4]) {
            expect(terrainSceneSchema.safeParse({ ...scene, worldScale }).success).toBe(true);
        }

        expect(terrainSceneSchema.safeParse({ ...scene, worldScale: 5 }).success).toBe(false);
        expect(terrainSceneSchema.safeParse({ ...scene, worldScale: 0 }).success).toBe(false);
        expect(terrainSceneSchema.safeParse({ ...scene, mode: 'location', worldScale: 2 }).success).toBe(false);
    });
});

describe('stampLookOf', () => {
    it('treats an absent look as painted', async () => {
        const { stampLookOf } = await import('@/lib/constants/terrain/world-channels');

        expect(stampLookOf({})).toBe('painted');
        expect(stampLookOf({ stampLook: 'schematic' })).toBe('schematic');
    });
});
