// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const create = vi.fn();

vi.mock('../renderer', () => ({ createTerrainRenderer: (...a: unknown[]) => create(...a) }));
vi.mock('../assets', () => ({
    createTerrainAssetCache: () => ({}),
    loadTerrainAssets: vi.fn(async () => true),
}));

import { renderTerrainPreview } from '../preview';

import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';

const scene = emptyScene('world', { w: 64, h: 48 }, 'color', 1, 'grass');

const masks = {} as MaskSet;

describe('renderTerrainPreview', () => {
    beforeEach(() => create.mockReset());

    it('falls back when WebGL2 is unavailable', async () => {
        const image = { width: 1, height: 1 } as ImageData;

        create.mockReturnValue(null);

        expect(await renderTerrainPreview(scene, masks, () => image)).toBe(image);
    });

    it('reads pixels at scene size and disposes the renderer', async () => {
        const image = { width: 64, height: 48 } as ImageData;

        const renderer = { uploadMasks: vi.fn(), readPixels: vi.fn(() => image), dispose: vi.fn() };

        create.mockReturnValue(renderer);

        const fallback = vi.fn();

        expect(await renderTerrainPreview(scene, masks, fallback)).toBe(image);
        expect(renderer.readPixels).toHaveBeenCalledWith(64, 48);
        expect(renderer.uploadMasks).toHaveBeenCalledWith(masks);
        expect(renderer.dispose).toHaveBeenCalled();
        expect(fallback).not.toHaveBeenCalled();
    });
});
