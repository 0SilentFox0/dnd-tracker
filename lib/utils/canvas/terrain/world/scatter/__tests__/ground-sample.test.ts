import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createAutoScatter } from '../auto-scatter';
import { createGroundSampler, type GroundSampler } from '../ground-sample';

import { type WorldChannel, worldSlot } from '@/lib/constants/terrain/world-channels';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';
import { FakeTerrainWorker, stubTerrainWorker } from '@/lib/workers/__tests__/fake-terrain-worker';
import { createTerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainScene } from '@/types/maps/terrain';

const scene: TerrainScene = { ...emptyWorldScene({ w: 1040, h: 720 }, 'color', 5), stampLook: 'schematic' };

const POINTS = Array.from({ length: 60 }, (_, i) => ({ x: (i * 173) % 1040, y: (i * 97) % 720 }));

const read = (ground: GroundSampler) => POINTS.map(({ x, y }) => [ground.tint(x, y), ground.snow(x, y), ground.desert(x, y)]);

const onPage = (masks: MaskSet) => {
    const ground = createGroundSampler(() => scene, () => masks);

    ground.reset();

    return read(ground);
};

function patch(masks: MaskSet, channel: WorldChannel, at: { x: number; y: number }, r = 24) {
    const slot = worldSlot(channel);

    for (let y = at.y - r; y < at.y + r; y++) for (let x = at.x - r; x < at.x + r; x++) masks.data[slot.mask][(y * masks.w + x) * 4 + slot.channel] = 230;

    return { rect: { x0: at.x - r, y0: at.y - r, x1: at.x + r, y1: at.y + r }, masks: [slot.mask] };
}

describe('ground under the stamps placed by hand', () => {
    beforeEach(() => void stubTerrainWorker(vi.stubGlobal));

    afterEach(() => vi.unstubAllGlobals());

    const setup = () => {
        const masks = createMaskSet(260, 180, 8);

        patch(masks, 'desert', { x: 60, y: 60 });
        patch(masks, 'snow', { x: 180, y: 120 });

        const ground = createGroundSampler(() => scene, () => masks);

        const auto = createAutoScatter(createTerrainWorker(), { settled: () => undefined, ground, stamps: () => undefined });

        auto.setScene(scene);
        auto.touch(masks);

        const paint = (channel: WorldChannel, at: { x: number; y: number }) => {
            const change = patch(masks, channel, at);

            auto.touch(masks, change.rect, change.masks);
        };

        const answered = async () => {
            const done = auto.settleAsync(() => undefined);

            await FakeTerrainWorker.last.answer();
            await done;
        };

        return { masks, ground, auto, paint, answered };
    };

    it('waits for the worker and then reads the same as when blurred on this thread', async () => {
        const { masks, ground, auto } = setup();

        const done = auto.settleAsync(() => undefined);

        expect(ground.ready).toBe(false);

        await FakeTerrainWorker.last.answer();
        await done;

        expect(ground.ready).toBe(true);
        expect(read(ground)).toEqual(onPage(masks));
        expect(read(ground).some(([, snow]) => Number(snow) > 0.5)).toBe(true);
    });

    it('follows a stroke, and stays as it is when the stroke leaves the biomes alone', async () => {
        const { masks, ground, paint, answered } = setup();

        await answered();

        const first = ground.version;

        paint('forest', { x: 100, y: 100 });
        await answered();

        expect(ground.version).toBe(first);

        paint('swamp', { x: 100, y: 60 });
        await answered();

        expect(ground.version).not.toBe(first);
        expect(read(ground)).toEqual(onPage(masks));
    });

    it('keeps what an outdated answer changed for the next one', async () => {
        const { masks, ground, auto, paint, answered } = setup();

        await answered();
        paint('swamp', { x: 100, y: 60 });

        const running = auto.settleAsync(() => undefined);

        paint('jungle', { x: 160, y: 40 });
        auto.settle();
        await FakeTerrainWorker.last.answer();
        await running;

        expect(read(ground)).toEqual(onPage(masks));

        paint('steppe', { x: 40, y: 140 });
        await answered();

        expect(read(ground)).toEqual(onPage(masks));
    });

    it('blurs on this thread without a worker', async () => {
        vi.stubGlobal('Worker', undefined);

        const { masks, ground, auto } = setup();

        const seen: boolean[] = [];

        await auto.settleAsync(() => seen.push(ground.ready));

        expect(seen[0]).toBe(true);
        expect(read(ground)).toEqual(onPage(masks));
    });
});
