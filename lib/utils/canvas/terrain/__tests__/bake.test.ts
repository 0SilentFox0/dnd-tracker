// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/utils/canvas/encode-opaque', () => ({ encodeOpaqueImage: vi.fn(async () => new Blob(['x'])) }));
vi.mock('@/lib/utils/canvas/map-art/bake', () => ({
    defaultCreateCanvas: () => ({ ctx: { putImageData: vi.fn() } }),
}));

import { bakeTerrainImage } from '../bake';

import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

describe('bakeTerrainImage', () => {
    it('settles the renderer before the first readPixels', async () => {
        const renderer = {
            setScene: vi.fn(),
            uploadMasks: vi.fn(),
            settle: vi.fn(),
            readPixels: vi.fn(() => ({ width: 8, height: 8 }) as ImageData),
        };

        const scene = emptyWorldScene({ w: 8, h: 8 }, 'color', 1);

        await bakeTerrainImage({
            renderer: renderer as never,
            scene,
            masks: createMaskSet(8, 8, 3),
            steps: [{ w: 8, h: 8 }] as never,
        });

        expect(renderer.settle.mock.invocationCallOrder[0]).toBeLessThan(renderer.readPixels.mock.invocationCallOrder[0]);
        expect(renderer.uploadMasks.mock.invocationCallOrder[0]).toBeLessThan(renderer.settle.mock.invocationCallOrder[0]);
    });
});
