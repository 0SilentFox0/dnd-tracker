import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createAutoScatter } from '../auto-scatter';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { type AutoColumns, packAutoStamps } from '@/lib/utils/canvas/terrain/stamps/auto-columns';
import { autoStampEntries } from '@/lib/utils/canvas/terrain/world/scatter/auto-entries';
import { createGroundSampler } from '@/lib/utils/canvas/terrain/world/scatter/ground-sample';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { paintWorldTargets } from '@/lib/utils/terrain/world/brush';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';
import { scatterAutoStamps } from '@/lib/utils/terrain/world/stamps/auto-stamps';
import { FakeTerrainWorker, sameMasks, stubTerrainWorker } from '@/lib/workers/__tests__/fake-terrain-worker';
import { createTerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainScene } from '@/types/maps/terrain';

const SIZE = { w: 1040, h: 720 };

const scene: TerrainScene = { ...emptyWorldScene(SIZE, 'color', 5), stampLook: 'schematic' };

const fresh = (masks: MaskSet, of: TerrainScene = scene) =>
    packAutoStamps(autoStampEntries(scatterAutoStamps(masks, of.size, of.seed, of.style, { worldScale: 1, look: of.stampLook }), of.size, of.style));

const everywhere = (value: number, channels: ('land' | 'forest')[]) => {
    const masks = createMaskSet(260, 180, 8);

    for (const channel of channels) {
        const slot = worldSlot(channel);

        for (let i = slot.channel; i < masks.data[slot.mask].length; i += 4) masks.data[slot.mask][i] = value;
    }

    return masks;
};

function forestAt(masks: MaskSet, x: number, y: number, white = true): { rect: DirtyRect; masks: number[] } {
    const r = 20;

    paintWorldTargets(masks, [{ channel: 'forest', white, alpha: 1 }], [{ x, y, r }]);

    return { rect: { x0: x - r, y0: y - r, x1: x + r + 1, y1: y + r + 1 }, masks: [worldSlot('forest').mask] };
}

describe('auto stamps of a world', () => {
    let shown: AutoColumns[];

    beforeEach(() => {
        stubTerrainWorker(vi.stubGlobal);
        shown = [];
    });

    afterEach(() => vi.unstubAllGlobals());

    const setup = (masks: MaskSet) => {
        const worker = createTerrainWorker();

        const settled = vi.fn();

        const ground = createGroundSampler(() => scene, () => masks);

        const auto = createAutoScatter(worker, { settled, ground, stamps: (entries) => shown.push(entries) });

        auto.setScene(scene);
        auto.touch(masks);

        const paint = (x: number, y: number, white?: boolean) => {
            const change = forestAt(masks, x, y, white);

            auto.touch(masks, change.rect, change.masks);
        };

        return { worker, auto, settled, ground, paint };
    };

    const opened = async (masks = everywhere(255, ['land'])) => {
        const all = setup(masks);

        const done = all.auto.settleAsync(() => undefined);

        await FakeTerrainWorker.last.answer();
        await done;

        return { ...all, masks };
    };

    it('sends the whole set first and then only the tiles under the stroke, never a buffer of the editor', async () => {
        const { auto, paint, masks } = await opened();

        paint(100, 100);

        const done = auto.settleAsync(() => undefined);

        await FakeTerrainWorker.last.answer();
        await done;

        const [full, stroke] = FakeTerrainWorker.last.posted;

        expect([full.update, stroke.update]).toEqual(['full', 'tiles']);
        expect(full.bytes).toBe(260 * 180 * 4 * 8);
        // x 80..120 and y 80..120 lie in the single tile 1:1
        expect(stroke.bytes).toBe(64 * 64 * 4);
        expect(masks.data.every((d) => d.byteLength > 0)).toBe(true);
        expect(sameMasks(FakeTerrainWorker.last.runner.masks, masks)).toBe(true);
        expect(shown.at(-1)).toEqual(fresh(masks));
        expect(shown.at(-1)?.count).toBeGreaterThan(0);
    });

    it.each(['inkarnate', 'bright'] as const)('gives the same painted stamps as on this thread, in the same order (%s)', async (atlasTone) => {
        const masks = everywhere(255, ['land']);

        const painted: TerrainScene = { ...scene, stampLook: 'painted', atlasTone };

        const { auto, paint } = setup(masks);

        paint(100, 100);
        auto.setScene(painted);

        const done = auto.settleAsync(() => undefined);

        await FakeTerrainWorker.last.answer();
        await done;

        const { size, seed, style } = painted;

        const expected = packAutoStamps(autoStampEntries(scatterAutoStamps(masks, size, seed, style, { worldScale: 1, look: 'painted', tone: atlasTone }), size, style, 1, atlasTone));

        expect(shown).toEqual([expected]);
        expect(expected.count).toBeGreaterThan(0);
    });

    it('twenty quick strokes cost three runs: the first, and what was latest when it ended', async () => {
        const { auto, paint, masks } = await opened();

        shown.length = 0;

        const ready = vi.fn();

        const waits = Array.from({ length: 20 }, (_, i) => {
            paint(20 + i * 10, 90);

            return auto.settleAsync(ready);
        });

        expect(FakeTerrainWorker.last.inbox).toHaveLength(1);

        while (await FakeTerrainWorker.last.answer());

        await Promise.all(waits);

        expect(FakeTerrainWorker.last.posted).toHaveLength(1 + 2);
        expect(shown).toEqual([fresh(masks)]);
        expect(sameMasks(FakeTerrainWorker.last.runner.masks, masks)).toBe(true);
        expect(ready).toHaveBeenCalledTimes(40);
    });

    it('does not show a result older than the scene or a scatter made on this thread', async () => {
        const { auto, paint, masks } = await opened();

        paint(60, 60);

        const outdated = auto.settleAsync(() => undefined);

        const inked: TerrainScene = { ...scene, style: 'ink' };

        shown.length = 0;

        expect(auto.setScene(inked)).toBe(true);
        expect(auto.setScene({ ...inked, labels: [] })).toBe(false);

        await FakeTerrainWorker.last.answer();
        await outdated;

        expect(shown).toEqual([]);

        const running = auto.settleAsync(() => undefined);

        paint(200, 60);
        auto.settle();
        await FakeTerrainWorker.last.answer();
        await running;

        expect(shown).toEqual([fresh(masks, inked)]);
    });

    it('sends everything again to a restarted worker, then falls back to this thread', async () => {
        const { auto, paint, masks } = await opened();

        const first = FakeTerrainWorker.last;

        paint(100, 100);

        const done = auto.settleAsync(() => undefined);

        first.crash();

        expect(FakeTerrainWorker.last).not.toBe(first);
        expect(FakeTerrainWorker.last.posted.map((p) => p.update)).toEqual(['full']);

        await FakeTerrainWorker.last.answer();
        await done;

        expect(shown.at(-1)).toEqual(fresh(masks));

        paint(180, 100);

        const last = auto.settleAsync(() => undefined);

        FakeTerrainWorker.last.crash();
        FakeTerrainWorker.last.crash();
        await last;

        expect(shown.at(-1)).toEqual(fresh(masks));
        expect(FakeTerrainWorker.all.every((w) => w.terminated)).toBe(true);

        paint(220, 100);
        await auto.settleAsync(() => undefined);

        expect(shown.at(-1)).toEqual(fresh(masks));
    });

    it('sends the whole set again after a failed job, another set, a new mask and an unknown change', async () => {
        const { auto, paint, masks } = await opened();

        const next = async (change: () => void, reply?: Parameters<FakeTerrainWorker['answer']>[0]) => {
            change();

            const done = auto.settleAsync(() => undefined);

            await FakeTerrainWorker.last.answer(reply);
            await done;

            return FakeTerrainWorker.last.posted.at(-1)?.update;
        };

        expect(await next(() => paint(50, 50), { ok: false, error: 'boom' })).toBe('tiles');
        expect(await next(() => paint(60, 50))).toBe('full');
        expect(await next(() => paint(70, 50))).toBe('tiles');
        expect(await next(() => auto.touch(masks))).toBe('full');
        expect(await next(() => (masks.data.push(new Uint8ClampedArray(masks.w * masks.h * 4)), paint(80, 50)))).toBe('full');

        const other = everywhere(255, ['land', 'forest']);

        expect(await next(() => auto.touch(other, { x0: 0, y0: 0, x1: 1, y1: 1 }, [0]))).toBe('full');
        expect(sameMasks(FakeTerrainWorker.last.runner.masks, other)).toBe(true);
        expect(shown.at(-1)).toEqual(fresh(other));
    });

    describe('renew, for the bake', () => {
        it('shows the last result again without a run while no edit came since', async () => {
            const { auto, settled, masks } = await opened();

            settled.mockClear();
            await auto.renew();

            expect(FakeTerrainWorker.last.posted).toHaveLength(1);
            expect(shown).toHaveLength(2);
            expect(shown[1]).toEqual(fresh(masks));
            expect(settled).toHaveBeenCalled();
        });

        it('waits for the running and the waiting job', async () => {
            const { auto, paint, masks } = await opened();

            paint(50, 50);
            void auto.settleAsync(() => undefined);
            paint(150, 50);
            void auto.settleAsync(() => undefined);

            let done = false;

            const renewed = auto.renew().then(() => (done = true));

            await FakeTerrainWorker.last.answer();

            expect(done).toBe(false);

            await FakeTerrainWorker.last.answer();
            await renewed;

            expect(shown.at(-1)).toEqual(fresh(masks));
        });

        it('scatters an unsettled edit in the worker', async () => {
            const { auto, paint, masks } = await opened();

            paint(50, 50);

            const renewed = auto.renew();

            await FakeTerrainWorker.last.answer();
            await renewed;

            expect(FakeTerrainWorker.last.posted.map((p) => p.update)).toEqual(['full', 'tiles']);
            expect(shown.at(-1)).toEqual(fresh(masks));
        });

        it('includes an edit made while it waited', async () => {
            const { auto, paint, masks } = await opened();

            paint(50, 50);

            const renewed = auto.renew();

            paint(150, 50);
            await FakeTerrainWorker.last.answer();
            await renewed;

            expect(shown.at(-1)).toEqual(fresh(masks));
        });
    });

    it('shows and reports nothing after dispose', async () => {
        const { auto, worker, paint } = await opened();

        const ready = vi.fn();

        paint(50, 50);
        shown.length = 0;

        const done = auto.settleAsync(ready);

        auto.dispose();
        worker.dispose();
        await done;

        expect(shown).toEqual([]);
        expect(ready).toHaveBeenCalledTimes(1);
    });
});
