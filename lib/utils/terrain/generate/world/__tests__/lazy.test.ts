import { createHash } from 'node:crypto';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { takeScatter } from '@/lib/utils/canvas/terrain/world/scatter/ready-scatter';
import { inSlices } from '@/lib/utils/common/async/in-slices';
import { generateWorld, worldSteps } from '@/lib/utils/terrain/generate/world';
import { generateWorldLazy } from '@/lib/utils/terrain/generate/world/lazy';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { FakeTerrainWorker, sameMasks, stubTerrainWorker } from '@/lib/workers/__tests__/fake-terrain-worker';

/** Fields are too long to compare number by number. */
const bytesOf = (field?: Float32Array | null) => field && createHash('sha256').update(new Uint8Array(field.buffer, field.byteOffset, field.byteLength)).digest('hex');

const req = { seed: 4, size: { w: 128, h: 96 }, style: 'color' as const };

describe('generateWorldLazy', () => {
    let world: ReturnType<typeof generateWorld>;

    beforeAll(() => {
        world = generateWorld(req);
        FakeTerrainWorker.all = [];
    });

    const expectSame = (a: { scene: unknown; masks: MaskSet }) => {
        expect(a.scene).toEqual(world.scene);
        expect(sameMasks(a.masks, world.masks)).toBe(true);
    };

    afterEach(() => {
        // the shared worker outlives a test; a crash without a job drops it
        FakeTerrainWorker.last?.crash();
        vi.unstubAllGlobals();
    });

    it('resolves to the same world as the sync generator without a worker', async () => {
        expectSame(await generateWorldLazy(req));
    });

    it('resolves to the same world from the worker', async () => {
        stubTerrainWorker(vi.stubGlobal);

        const job = generateWorldLazy(req);

        await FakeTerrainWorker.last.answer();
        expectSame(await job);
    });

    it('resolves to the same world on the page after the worker failed', async () => {
        stubTerrainWorker(vi.stubGlobal);

        const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        const failing = generateWorldLazy(req);

        await FakeTerrainWorker.last.answer({ ok: false, error: 'boom' });
        expectSame(await failing);
        expect(log).toHaveBeenCalledWith(expect.stringContaining('generating on the page'), expect.any(Error));

        log.mockRestore();
    });

    it('comes with the same stamps from the worker and from the page', async () => {
        const onPage = await generateWorldLazy(req);

        stubTerrainWorker(vi.stubGlobal);

        const job = generateWorldLazy(req);

        await FakeTerrainWorker.last.answer();

        const inWorker = await job;

        const [page, worker] = [onPage, inWorker].map(({ scene, masks }) => takeScatter(scene, masks));

        expect(page?.stamps.count).toBeGreaterThan(0);
        expect(page?.stamps).toEqual(worker?.stamps);
        expect(page?.ground.fields.map(bytesOf)).toEqual(worker?.ground.fields.map(bytesOf));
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
