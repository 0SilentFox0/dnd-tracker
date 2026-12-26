// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const create = vi.fn();

vi.mock('@/lib/utils/canvas/terrain/renderer', () => ({ createTerrainRenderer: (...a: unknown[]) => create(...a) }));
vi.mock('@/lib/utils/common/browser/image-decode', () => ({ loadImage: vi.fn(async () => ({})) }));

import { releaseTerrainPreview, renderTerrainPreview } from '../preview';

import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';

const scene = emptyScene('world', { w: 64, h: 48 }, 'color', 1, 'grass');

const masks = {} as MaskSet;

function fakeRenderer(image = { width: 64, height: 48 } as ImageData) {
    return {
        warm: () => Promise.resolve(),
        setScene: vi.fn(),
        setSettlementLabels: vi.fn(),
        setStamps: vi.fn(),
        uploadMasks: vi.fn(),
        settleAsync: vi.fn(() => Promise.resolve()),
        prepareStamps: () => Promise.resolve(),
        readPixels: vi.fn(() => image),
        dispose: vi.fn(),
    };
}

describe('renderTerrainPreview', () => {
    beforeEach(() => {
        releaseTerrainPreview();
        create.mockReset();
    });

    it('falls back when WebGL2 is unavailable', async () => {
        const image = { width: 1, height: 1 } as ImageData;

        create.mockReturnValue(null);

        expect(await renderTerrainPreview(scene, masks, () => image)).toBe(image);
    });

    it('reads pixels at scene size', async () => {
        const image = { width: 64, height: 48 } as ImageData;

        const renderer = fakeRenderer(image);

        create.mockReturnValue(renderer);

        const fallback = vi.fn();

        expect(await renderTerrainPreview(scene, masks, fallback)).toBe(image);
        expect(renderer.readPixels).toHaveBeenCalledWith(64, 48, { topAlpha: false });
        expect(renderer.uploadMasks).toHaveBeenCalledWith(masks);
        expect(renderer.settleAsync.mock.invocationCallOrder[0]).toBeLessThan(
            renderer.readPixels.mock.invocationCallOrder[0]
        );
        expect(fallback).not.toHaveBeenCalled();
    });

    it('hands the translated labels to the renderer before the scene', async () => {
        const renderer = fakeRenderer();

        create.mockReturnValue(renderer);

        await renderTerrainPreview(scene, masks, vi.fn(), () => false, { north: 'Пн' });

        expect(renderer.setSettlementLabels).toHaveBeenCalledWith({ north: 'Пн' });
        expect(renderer.setSettlementLabels.mock.invocationCallOrder[0]).toBeLessThan(renderer.setScene.mock.invocationCallOrder[0]);
    });

    it('keeps the renderer and its textures for the next preview, until they are released', async () => {
        const first = fakeRenderer();

        const second = fakeRenderer();

        create.mockReturnValueOnce(first).mockReturnValueOnce(second);

        await renderTerrainPreview(scene, masks, vi.fn());
        await renderTerrainPreview(scene, masks, vi.fn());

        expect(create).toHaveBeenCalledTimes(1);
        expect(first.setScene.mock.calls.map((call) => call[1].size > 0)).toEqual([true, false]);
        expect(first.dispose).not.toHaveBeenCalled();

        releaseTerrainPreview();

        expect(first.dispose).toHaveBeenCalledTimes(1);

        await renderTerrainPreview(scene, masks, vi.fn());

        expect(second.setScene.mock.calls[0][1].size).toBeGreaterThan(0);
    });

    it('a preview given up in the middle reads no pixels', async () => {
        const renderer = fakeRenderer();

        create.mockReturnValue(renderer);

        let stopped = false;

        renderer.settleAsync.mockImplementation(async () => {
            stopped = true;
        });

        vi.stubGlobal('ImageData', class { constructor(readonly width: number, readonly height: number) {} });

        expect((await renderTerrainPreview(scene, masks, vi.fn(), () => stopped)).width).toBe(1);
        expect(renderer.readPixels).not.toHaveBeenCalled();

        vi.unstubAllGlobals();
    });

    it('falls back when rendering throws', async () => {
        const renderer = fakeRenderer();

        renderer.readPixels.mockImplementation(() => {
            throw new Error('MAX_TEXTURE_SIZE');
        });
        create.mockReturnValue(renderer);

        const image = { width: 1, height: 1 } as ImageData;

        expect(await renderTerrainPreview(scene, masks, () => image)).toBe(image);
        expect(renderer.dispose).toHaveBeenCalled();
    });
});
