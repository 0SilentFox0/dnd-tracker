// @vitest-environment happy-dom
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/utils/canvas/encode-opaque', () => ({ encodeOpaqueImage: vi.fn(async () => new Blob(['x'])) }));
vi.mock('@/lib/utils/canvas/map-art/bake', () => ({
    defaultCreateCanvas: () => ({ ctx: { putImageData: vi.fn() } }),
}));

import { bakeTerrainImage, TerrainBakeTooLarge } from '../bake';

import { MAX_WORLD_MAP_BYTES } from '@/lib/constants/campaign/world';
import { encodeOpaqueImage } from '@/lib/utils/canvas/encode-opaque';
import { encodeOffPage } from '@/lib/utils/canvas/terrain/bake/map';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';
import { FakeTerrainWorker, stubTerrainWorker } from '@/lib/workers/__tests__/fake-terrain-worker';

const scene = emptyWorldScene({ w: 8, h: 8 }, 'color', 1);

const steps = [
    { w: 8, h: 8 },
    { w: 4, h: 4 },
];

const setup = () => {
    const frames: Uint8ClampedArray[] = [];

    const renderer = {
        setScene: vi.fn(),
        prepareBake: vi.fn(async () => undefined),
        readPixels: vi.fn((w: number, h: number) => {
            const data = new Uint8ClampedArray(w * h * 4).fill(7);

            frames.push(data);

            return { data, width: w, height: h } as ImageData;
        }),
    };

    const bake = () => bakeTerrainImage({ renderer: renderer as never, scene, masks: createMaskSet(8, 8, 3), steps, encode: encodeOffPage });

    return { renderer, frames, bake };
};

describe('bakeTerrainImage', () => {
    beforeEach(() => vi.mocked(encodeOpaqueImage).mockClear());

    it('prepares the scene and the masks before the first readPixels', async () => {
        const { renderer, bake } = setup();

        const order: string[] = [];

        renderer.setScene.mockImplementation(() => order.push('scene'));
        renderer.prepareBake.mockImplementation(async () => {
            await Promise.resolve();
            order.push('masks');
        });

        const read = renderer.readPixels.getMockImplementation();

        renderer.readPixels.mockImplementation((w, h) => {
            order.push('read');

            return read?.(w, h) as ImageData;
        });

        expect(await bake()).toMatchObject({ w: 8, h: 8, step: 0 });
        expect(order).toEqual(['scene', 'masks', 'read']);
    });

    describe('with a worker', () => {
        const blobOf = (size: number) => ({ size, type: 'image/webp' }) as Blob;

        const next = async () => {
            await vi.waitFor(() => expect(FakeTerrainWorker.all.at(-1)?.inbox).toHaveLength(1));

            return FakeTerrainWorker.last;
        };

        // the shared worker outlives a test, so the stub does too
        beforeAll(() => {
            stubTerrainWorker(vi.stubGlobal);
            vi.stubGlobal('OffscreenCanvas', class {});
        });

        afterAll(() => {
            vi.unstubAllGlobals();
        });

        it('hands the pixels over instead of copying them, and takes a smaller step when the file is too big', async () => {
            const { frames, bake } = setup();

            const baked = bake();

            const worker = await next();

            expect(worker.inbox[0].job).toMatchObject({ kind: 'encode', w: 8, h: 8, quality: 0.8, pixels: new Uint8ClampedArray(256).fill(7) });
            expect(frames[0].byteLength).toBe(0);

            const small = blobOf(10);

            vi.spyOn(worker.runner, 'run').mockResolvedValueOnce(blobOf(MAX_WORLD_MAP_BYTES + 1)).mockResolvedValueOnce(small);
            await worker.answer();
            await next();
            await worker.answer();

            expect(await baked).toEqual({ blob: small, w: 4, h: 4, step: 1 });
            expect(encodeOpaqueImage).not.toHaveBeenCalled();
        });

        it('reads the frame again and encodes it here when the worker fails', async () => {
            const { renderer, bake } = setup();

            const baked = bake();

            await (await next()).answer({ ok: false, error: 'no canvas' });

            expect(await baked).toMatchObject({ w: 8, h: 8, step: 0 });
            expect(renderer.readPixels.mock.calls).toEqual([[8, 8], [8, 8]]);
            expect(encodeOpaqueImage).toHaveBeenCalledTimes(1);
        });

        it('fails when every step is too big, and when the frame cannot be read', async () => {
            const { renderer, bake } = setup();

            const huge = bake();

            for (let i = 0; i < steps.length; i++) {
                const worker = await next();

                vi.spyOn(worker.runner, 'run').mockResolvedValueOnce(blobOf(MAX_WORLD_MAP_BYTES + 1));
                await worker.answer();
            }

            await expect(huge).rejects.toBeInstanceOf(TerrainBakeTooLarge);

            renderer.readPixels.mockImplementation(() => {
                throw new Error('terrain: the renderer lost its context');
            });

            await expect(bake()).rejects.toThrow('lost its context');
        });
    });
});
