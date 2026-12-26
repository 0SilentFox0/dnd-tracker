import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createTerrainWorker, sharedTerrainWorker, type TerrainPost } from '../terrain-client';
import { FakeTerrainWorker, stubTerrainWorker } from './fake-terrain-worker';

import { NO_AUTO_STAMPS } from '@/lib/utils/canvas/terrain/stamps/auto-columns';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';

const scatter = (): TerrainPost<'scatter'> => ({
    job: {
        kind: 'scatter',
        update: { kind: 'full', masks: createMaskSet(8, 8, 8) },
        params: { size: { w: 32, h: 32 }, seed: 1, style: 'color', worldScale: 1, look: 'schematic', tone: 'inkarnate' },
    },
});

/** An empty map: nothing to scatter and no biome under the stamps. */
const EMPTY = { stamps: NO_AUTO_STAMPS, ground: { w: 8, h: 8, fields: Array(12).fill(null) } };

describe('terrain worker client', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        stubTerrainWorker(vi.stubGlobal);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('starts with the first job and answers it', async () => {
        const worker = createTerrainWorker();

        expect(FakeTerrainWorker.all).toHaveLength(0);

        const job = worker.run(scatter);

        await FakeTerrainWorker.last.answer();

        expect(await job).toEqual(EMPTY);
        expect(FakeTerrainWorker.all).toHaveLength(1);
    });

    it('is null without workers', () => {
        vi.stubGlobal('Worker', undefined);

        expect(createTerrainWorker().run(scatter)).toBeNull();
    });

    it('restarts once after a crash and makes the message again, then gives up', async () => {
        const worker = createTerrainWorker();

        const build = vi.fn(scatter);

        const job = worker.run(build);

        worker.holder = {};
        FakeTerrainWorker.last.crash();

        expect(FakeTerrainWorker.all.map((w) => w.terminated)).toEqual([true, false]);
        expect(build).toHaveBeenCalledTimes(2);
        expect(worker.holder).toBeNull();

        FakeTerrainWorker.last.crash();

        await expect(job).rejects.toThrow('terrain worker failed');
        expect(worker.broken).toBe(true);
        expect(worker.run(scatter)).toBeNull();
        expect(FakeTerrainWorker.all).toHaveLength(2);
    });

    it('may restart again once the restarted worker has answered', async () => {
        const worker = createTerrainWorker();

        const first = worker.run(scatter);

        FakeTerrainWorker.last.crash();
        await FakeTerrainWorker.last.answer();
        await first;

        const second = worker.run(scatter);

        FakeTerrainWorker.last.crash();
        await FakeTerrainWorker.last.answer();

        expect(await second).toEqual(EMPTY);
        expect(FakeTerrainWorker.all).toHaveLength(3);
    });

    it('a crash while nothing runs starts nothing until the next job', async () => {
        const worker = createTerrainWorker();

        const first = worker.run(scatter);

        await FakeTerrainWorker.last.answer();
        await first;
        FakeTerrainWorker.last.crash();

        expect(FakeTerrainWorker.all).toHaveLength(1);

        const second = worker.run(scatter);

        await FakeTerrainWorker.last.answer();

        expect(await second).toEqual(EMPTY);
        expect(FakeTerrainWorker.all).toHaveLength(2);
    });

    it('rejects an answer that belongs to another kind of job', async () => {
        const job = createTerrainWorker().run(scatter);

        await FakeTerrainWorker.last.answer({ kind: 'encode' });

        await expect(job).rejects.toThrow('another job');
    });

    it('a failed job rejects without a restart, and the masks of the worker are not trusted any more', async () => {
        const worker = createTerrainWorker();

        const job = worker.run(scatter);

        worker.holder = {};
        await FakeTerrainWorker.last.answer({ ok: false, error: 'boom' });

        await expect(job).rejects.toThrow('boom');
        expect(worker.holder).toBeNull();
        expect(FakeTerrainWorker.all).toHaveLength(1);
    });

    it('a silent worker counts as crashed, counted from its last answer', async () => {
        const worker = createTerrainWorker();

        const jobs = [worker.run(scatter), worker.run(scatter)];

        await vi.advanceTimersByTimeAsync(50_000);
        await FakeTerrainWorker.last.answer();
        await vi.advanceTimersByTimeAsync(50_000);

        expect(FakeTerrainWorker.all).toHaveLength(1);

        await vi.advanceTimersByTimeAsync(10_000);

        expect(FakeTerrainWorker.all).toHaveLength(2);

        await FakeTerrainWorker.last.answer();

        expect(await Promise.all(jobs)).toEqual([EMPTY, EMPTY]);
    });

    it('an aborted job rejects at once and frees the worker for the others, without counting as a crash', async () => {
        const worker = createTerrainWorker();

        const stop = new AbortController();

        const build = vi.fn(scatter);

        const running = worker.run(scatter, stop.signal);

        const waiting = worker.run(build);

        stop.abort();

        await expect(running).rejects.toThrow(/abort/i);
        expect(FakeTerrainWorker.all.map((w) => w.terminated)).toEqual([true, false]);
        expect(build).toHaveBeenCalledTimes(2);

        await FakeTerrainWorker.last.answer();

        expect(await waiting).toEqual(EMPTY);
        expect(worker.broken).toBe(false);
    });

    it('aborting the only job stops the worker; one that is done or never started changes nothing', async () => {
        const worker = createTerrainWorker();

        const stop = new AbortController();

        const only = worker.run(scatter, stop.signal);

        stop.abort();

        await expect(only).rejects.toThrow(/abort/i);
        expect(FakeTerrainWorker.last.terminated).toBe(true);
        await expect(worker.run(scatter, stop.signal)).rejects.toThrow(/abort/i);
        expect(FakeTerrainWorker.all).toHaveLength(1);

        const late = new AbortController();

        const done = worker.run(scatter, late.signal);

        await FakeTerrainWorker.last.answer();
        await done;
        late.abort();

        expect(FakeTerrainWorker.last.terminated).toBe(false);
    });

    it('dispose kills the worker, rejects what is awaited and starts nothing again', async () => {
        const worker = createTerrainWorker();

        const job = worker.run(scatter);

        worker.dispose();

        expect(FakeTerrainWorker.last.terminated).toBe(true);
        await expect(job).rejects.toThrow('closed');
        expect(worker.run(scatter)).toBeNull();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('the shared worker stops when idle, starts again on demand and is replaced once broken', async () => {
        const worker = sharedTerrainWorker();

        const job = worker.run(scatter);

        await vi.advanceTimersByTimeAsync(40_000);

        expect(FakeTerrainWorker.last.terminated).toBe(false);

        await FakeTerrainWorker.last.answer();
        await job;
        await vi.advanceTimersByTimeAsync(30_000);

        expect(FakeTerrainWorker.last.terminated).toBe(true);
        expect(sharedTerrainWorker()).toBe(worker);

        const lost = worker.run(scatter);

        FakeTerrainWorker.last.crash();
        FakeTerrainWorker.last.crash();

        await expect(lost).rejects.toThrow();
        expect(sharedTerrainWorker()).not.toBe(worker);
    });
});
