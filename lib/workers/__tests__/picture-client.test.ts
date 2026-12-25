import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { FakeTerrainWorker, stubTerrainWorker } from './fake-terrain-worker';

import { emptyScene } from '@/lib/utils/terrain/scene';

const masks = { w: 1, h: 1, data: [] };

const subject = { scene: emptyScene('location', { w: 8, h: 8 }, 'color', 1, 'grass'), masks };

const answer = async (value: unknown) => {
    const worker = FakeTerrainWorker.last;

    vi.spyOn(worker.runner, 'run').mockResolvedValueOnce(value as never);
    await worker.answer();
};

let pictureOffPage: typeof import('../picture-client').pictureOffPage;

describe('pictureOffPage', () => {
    // the worker of the pictures outlives a test, so the stubs do too
    beforeAll(async () => {
        stubTerrainWorker(vi.stubGlobal);
        vi.stubGlobal('OffscreenCanvas', class {});
        // another test of this process may have left a worker behind
        vi.resetModules();
        ({ pictureOffPage } = await import('../picture-client'));
    });

    afterAll(() => void vi.unstubAllGlobals());

    it('hands a settlement to the worker, a world or a battle map to the page', async () => {
        for (const mode of ['world', 'battle'] as const) {
            expect(await pictureOffPage('preview', { scene: emptyScene(mode, { w: 8, h: 8 }, 'color', 1, 'grass'), masks })).toBeNull();
        }

        expect(FakeTerrainWorker.all).toHaveLength(0);

        const picture = pictureOffPage('preview', subject);

        expect(FakeTerrainWorker.last.inbox[0].job).toEqual({ kind: 'preview', subject });
        await answer({ width: 8, height: 8 });

        expect(await picture).toEqual({ width: 8, height: 8 });
    });

    it('leaves one picture to the page after a failure, and every one when the worker cannot draw', async () => {
        const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        const failed = pictureOffPage('bake', subject);

        await FakeTerrainWorker.last.answer({ ok: false, error: 'out of memory' });

        expect(await failed).toBeNull();
        expect(report).toHaveBeenCalledOnce();

        const without = pictureOffPage('bake', subject);

        await answer(null);

        expect(await without).toBeNull();
        expect(await pictureOffPage('bake', subject)).toBeNull();
        expect(FakeTerrainWorker.last.posted).toHaveLength(3);
    });
});
