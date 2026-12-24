import { afterEach, describe, expect, it, vi } from 'vitest';

import { inSlices } from '@/lib/utils/common/in-slices';
import { generateWorld, worldSteps } from '@/lib/utils/terrain/generate/world';
import { generateWorldLazy } from '@/lib/utils/terrain/generate/world/lazy';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { FakeTerrainWorker, sameMasks, stubTerrainWorker } from '@/lib/workers/__tests__/fake-terrain-worker';

const req = { seed: 4, size: { w: 128, h: 96 }, style: 'color' as const };

const expectSame = (a: { scene: unknown; masks: MaskSet }) => {
    const b = generateWorld(req);

    expect(a.scene).toEqual(b.scene);
    expect(sameMasks(a.masks, b.masks)).toBe(true);
};

describe('generateWorldLazy', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('resolves to the same world as the sync generator without a worker', async () => {
        expectSame(await generateWorldLazy(req));
    });

    it('resolves to the same world from the worker, and on the page after the worker failed', async () => {
        stubTerrainWorker(vi.stubGlobal);

        const job = generateWorldLazy(req);

        await FakeTerrainWorker.last.answer();
        expectSame(await job);

        const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        const failing = generateWorldLazy(req);

        await FakeTerrainWorker.last.answer({ ok: false, error: 'boom' });
        expectSame(await failing);
        expect(log).toHaveBeenCalledWith(expect.stringContaining('generating on the page'), expect.any(Error));

        log.mockRestore();
    });

    it('stops in the worker and on the page without falling back', async () => {
        stubTerrainWorker(vi.stubGlobal);

        const inWorker = new AbortController();

        const job = generateWorldLazy(req, inWorker.signal);

        inWorker.abort();

        await expect(job).rejects.toThrow(/abort/i);

        vi.stubGlobal('Worker', undefined);

        const onPage = new AbortController();

        const slices = generateWorldLazy(req, onPage.signal);

        onPage.abort();

        await expect(slices).rejects.toThrow(/abort/i);
    });
});

describe('the generator in slices', () => {
    it('gives the page back many times while it runs', async () => {
        let clock = 0;

        vi.spyOn(performance, 'now').mockImplementation(() => (clock += 25));

        let tasks = 0;

        const real = globalThis.setTimeout;

        const spy = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void, ms?: number) => {
            tasks++;

            return real(fn, ms);
        }) as never);

        const steps = worldSteps({ ...req, size: { w: 512, h: 512 } });

        await inSlices(steps);

        expect(tasks).toBeGreaterThan(10);

        spy.mockRestore();
        vi.restoreAllMocks();
    });
});
