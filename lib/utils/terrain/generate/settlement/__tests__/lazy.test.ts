import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { generateLocationLazy } from '@/lib/utils/terrain/generate/settlement/lazy';
import { DEFAULT_LOCATION_PARAMS, NAME_PARTS } from '@/lib/utils/terrain/generate/settlement/params';
import { generateLocationScene } from '@/lib/utils/terrain/generate/settlement/scene';
import { FakeTerrainWorker, stubTerrainWorker } from '@/lib/workers/__tests__/fake-terrain-worker';

const req = { seed: 5, size: { w: 256, h: 180 }, style: 'color' as const };

const names = { prefix: Array(NAME_PARTS.prefix).fill('Oak'), suffix: Array(NAME_PARTS.suffix).fill('ford'), subtitle: 'Village' };

const make = (signal?: AbortSignal) => generateLocationLazy(req, DEFAULT_LOCATION_PARAMS, names, signal);

const { scene } = generateLocationScene(req, DEFAULT_LOCATION_PARAMS, names);

/** The frames that the page has been asked for. */
let frames: FrameRequestCallback[];

beforeEach(() => {
    frames = [];
    FakeTerrainWorker.all = [];
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
});

afterEach(() => {
    // the shared worker outlives a test; a crash without a job drops it
    FakeTerrainWorker.last?.crash();
    vi.unstubAllGlobals();
});

describe('generateLocationLazy', () => {
    it('makes the settlement of the seed in the worker', async () => {
        stubTerrainWorker(vi.stubGlobal);

        const job = make();

        await FakeTerrainWorker.last.answer();

        expect((await job).scene).toEqual(scene);
        expect(frames).toHaveLength(0);
        expect(scene.settlement?.houses.length).toBeGreaterThan(0);
        expect(scene.settlement?.name).toBe('Oakford');
    });

    it('is stopped while the worker runs, at once and without another try', async () => {
        stubTerrainWorker(vi.stubGlobal);

        const stop = new AbortController();

        const job = make(stop.signal);

        const running = FakeTerrainWorker.last;

        stop.abort();

        await expect(job).rejects.toThrow(/abort/i);
        expect(running.terminated).toBe(true);
        expect(frames).toHaveLength(0);
    });

    it('makes the same settlement on the page after the worker failed', async () => {
        stubTerrainWorker(vi.stubGlobal);

        const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        const job = make();

        await FakeTerrainWorker.last.answer({ ok: false, error: 'boom' });

        expect((await job).scene).toEqual(scene);
        expect(log).toHaveBeenCalledWith(expect.stringContaining('generating on the page'), expect.any(Error));

        log.mockRestore();
    });

    it('without a worker the page shows first that it works, and starts nothing once it is stopped', async () => {
        const stop = new AbortController();

        const job = make(stop.signal);

        await vi.waitFor(() => expect(frames).toHaveLength(1));
        stop.abort();
        frames[0](0);

        await expect(job).rejects.toThrow(/abort/i);
    });

    it('without a worker also a hidden page that draws no frames makes it', async () => {
        expect((await make()).scene).toEqual(scene);
    });
});
