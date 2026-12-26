// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ create: vi.fn(), log: [] as string[] }));

vi.mock('@/lib/utils/canvas/terrain/renderer', () => ({ createTerrainRenderer: mocks.create }));
vi.mock('@/lib/utils/canvas/terrain/assets', () => ({
    createTerrainAssetCache: () => ({ textures: new Set() }),
    loadTerrainAssets: async (_r: unknown, _s: unknown, _a: unknown, cancelled: () => boolean) => !cancelled(),
}));
vi.mock('@/lib/utils/common/async/idle', () => ({
    whenIdle: (run: () => void) => {
        mocks.log.push('pause');
        queueMicrotask(run);

        return () => undefined;
    },
}));

import { createSwatchPress, releaseSwatches, type SwatchBatch } from '../swatch-press';

const print = createSwatchPress<string>();

const drawn = new Set<string>();

const batch = (ids: string[], over: Partial<SwatchBatch<string>> = {}): SwatchBatch<string> => ({
    missing: () => ids.filter((id) => !drawn.has(id)),
    px: 8,
    scene: () => ({}) as never,
    draw: (_, id) => {
        mocks.log.push(id);

        return {} as ImageData;
    },
    done: (id) => drawn.add(id),
    cancelled: () => false,
    ...over,
});

const fakeRenderer = () => ({ dispose: vi.fn() });

beforeEach(async () => {
    releaseSwatches();
    await print(batch([]));
    drawn.clear();
    mocks.log.length = 0;
    mocks.create.mockReset().mockImplementation(fakeRenderer);
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ putImageData: vi.fn(), getExtension: () => null })) as never;
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:,');
});

describe('createSwatchPress', () => {
    it('leaves the page free between two tiles', async () => {
        await print(batch(['a', 'b']));

        expect(mocks.log).toEqual(['pause', 'a', 'pause', 'pause', 'b', 'pause']);
    });

    it('batches asked for together take turns with one renderer and draw a tile once', async () => {
        await Promise.all([print(batch(['a', 'b'])), print(batch(['b', 'c']))]);

        expect(mocks.log.filter((entry) => entry !== 'pause')).toEqual(['a', 'b', 'c']);
        expect(mocks.create).toHaveBeenCalledTimes(1);
    });

    it('a panel that is gone stops its batch after the tile in work', async () => {
        let gone = false;

        await print(batch(['a', 'b'], { cancelled: () => gone, done: () => void (gone = true) }));

        expect(mocks.log.filter((entry) => entry !== 'pause')).toEqual(['a']);
    });

    it('gives the renderer back on release and after a failure', async () => {
        const made = [fakeRenderer(), fakeRenderer()];

        mocks.create.mockReset().mockReturnValueOnce(made[0]).mockReturnValueOnce(made[1]);

        await print(batch(['a']));
        releaseSwatches();
        await print(batch(['b']));

        expect(made[0].dispose).toHaveBeenCalledTimes(1);
        expect(made[1].dispose).not.toHaveBeenCalled();

        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        await print(batch(['c'], { draw: () => Promise.reject(new Error('lost')) }));

        expect(made[1].dispose).toHaveBeenCalledTimes(1);
        error.mockRestore();
    });
});
