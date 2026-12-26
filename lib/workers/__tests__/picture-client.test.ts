import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { FakeTerrainWorker, stubTerrainWorker } from './fake-terrain-worker';

import { emptyScene } from '@/lib/utils/terrain/scene';

const masks = { w: 1, h: 1, data: [] };

const subject = { scene: emptyScene('location', { w: 8, h: 8 }, 'color', 1, 'grass'), masks };

const posted = () => vi.waitFor(() => expect(FakeTerrainWorker.last?.inbox).toHaveLength(1));

const answer = async (value: unknown) => {
    await posted();

    const worker = FakeTerrainWorker.last;

    vi.spyOn(worker.runner, 'run').mockResolvedValueOnce(value as never);
    await worker.answer();
};

let client: typeof import('../picture-client');

let renderTerrainPreview: typeof import('@/lib/utils/canvas/terrain/preview/preview').renderTerrainPreview;

describe('pictures drawn off the page', () => {
    // the worker of the pictures outlives a test, so the stubs do too
    beforeAll(async () => {
        stubTerrainWorker(vi.stubGlobal);
        vi.stubGlobal('OffscreenCanvas', class {});
        // another test of this process may have left a worker behind
        vi.resetModules();
        client = await import('../picture-client');
        ({ renderTerrainPreview } = await import('@/lib/utils/canvas/terrain/preview/preview'));
    });

    afterAll(() => void vi.unstubAllGlobals());

    it('hands a settlement to the worker, a world or a battle map to the page', async () => {
        for (const mode of ['world', 'battle'] as const) {
            expect(await client.previewOffPage({ scene: emptyScene(mode, { w: 8, h: 8 }, 'color', 1, 'grass'), masks }, () => false)).toBeNull();
        }

        expect(FakeTerrainWorker.all).toHaveLength(0);

        const picture = client.previewOffPage(subject, () => false);

        await posted();
        expect(FakeTerrainWorker.last.inbox[0].job).toEqual({ kind: 'preview', subject, halve: false });
        await answer({ width: 8, height: 8 });

        expect(await picture).toEqual({ width: 8, height: 8 });
    });

    it('draws no preview that was given up while another one was in work', async () => {
        vi.stubGlobal('ImageData', class { constructor(readonly width: number, readonly height: number) {} });

        const { last } = FakeTerrainWorker;

        const before = last.posted.length;

        const wanted = { seed: 0 };

        const ask = (seed: number) => {
            wanted.seed = seed;

            return renderTerrainPreview({ ...subject.scene, seed }, masks, () => new ImageData(2, 2), () => wanted.seed !== seed);
        };

        const first = ask(1);

        await posted();

        const previews = [first, ...[2, 3, 4].map(ask)];

        await answer({ width: 8, height: 1 });
        await answer({ width: 8, height: 4 });

        expect((await Promise.all(previews)).map(({ height }) => height)).toEqual([1, 1, 1, 4]);
        expect(last.posted).toHaveLength(before + 2);
    });

    it('leaves one picture to the page after a failure, and every one when the worker cannot draw', async () => {
        const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        const before = FakeTerrainWorker.last.posted.length;

        const failed = client.bakeOffPage(subject);

        await posted();
        await FakeTerrainWorker.last.answer({ ok: false, error: 'out of memory' });

        expect(await failed).toBeNull();
        expect(report).toHaveBeenCalledOnce();

        const without = client.bakeOffPage(subject);

        await answer(null);

        expect(await without).toBeNull();
        expect(await client.bakeOffPage(subject)).toBeNull();
        expect(FakeTerrainWorker.last.posted).toHaveLength(before + 2);
    });
});
