import { describe, expect, it, vi } from 'vitest';

import { createGroundArray } from '../ground-array';
import { worldPassBytes } from '../pass';

import { GROUND_LAYER_EDGE, WORLD_GROUND_LAYERS } from '@/lib/constants/terrain/world-channels';

describe('ground array', () => {
    it('allocates 512 squared layers for every ground texture', () => {
        const texStorage3D = vi.fn();

        const gl = {
            createTexture: () => ({}),
            bindTexture: vi.fn(),
            texStorage3D,
            texParameteri: vi.fn(),
            TEXTURE_2D_ARRAY: 1,
            TEXTURE_WRAP_S: 2,
            TEXTURE_WRAP_T: 3,
            TEXTURE_MIN_FILTER: 4,
            TEXTURE_MAG_FILTER: 5,
            RGBA8: 6,
        } as unknown as WebGL2RenderingContext;

        createGroundArray(gl);

        expect(GROUND_LAYER_EDGE).toBe(512);
        expect(texStorage3D).toHaveBeenCalledWith(1, 10, 6, 512, 512, WORLD_GROUND_LAYERS.length);
        expect(WORLD_GROUND_LAYERS.length).toBe(19);
        expect(WORLD_GROUND_LAYERS.indexOf('dungeon-dark-stone-1')).toBe(18);
    });

    it('keeps the world pass within the GPU budget at 4096x2731', () => {
        expect(worldPassBytes({ w: 4096, h: 2731 })).toBeLessThanOrEqual(160 * 1024 * 1024);
    });
});
