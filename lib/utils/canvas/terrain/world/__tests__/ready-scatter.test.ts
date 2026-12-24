import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createAutoScatter } from '../auto-scatter';
import { keepScatter, takeScatter } from '../ready-scatter';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import type { AutoColumns } from '@/lib/utils/canvas/terrain/auto-columns';
import { createGroundSampler } from '@/lib/utils/canvas/terrain/world/ground-sample';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { paintWorldTargets } from '@/lib/utils/terrain/world/brush';
import { FakeTerrainWorker, sameMasks, stubTerrainWorker } from '@/lib/workers/__tests__/fake-terrain-worker';
import { createTerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainJobResults } from '@/lib/workers/terrain-jobs';
import { createTerrainRunner } from '@/lib/workers/terrain-runner';

const SIZE = { w: 1040, h: 720 };

function generated() {
    const made = createTerrainRunner().run({ kind: 'generate', req: { seed: 11, size: SIZE, style: 'color', extra: { worldScale: 3 } } }) as TerrainJobResults['generate'];

    const { scene, masks, scatter } = made;

    if (!scatter) throw new Error('no stamps');

    keepScatter({ scene, masks }, scatter);

    return { scene, masks, scatter };
}

describe('a map that comes with its stamps', () => {
    let shown: AutoColumns[];

    beforeEach(() => {
        stubTerrainWorker(vi.stubGlobal);
        shown = [];
    });

    afterEach(() => vi.unstubAllGlobals());

    function open({ scene, masks }: ReturnType<typeof generated>, of = scene) {
        const ground = createGroundSampler(() => of, () => masks);

        const auto = createAutoScatter(createTerrainWorker(), { settled: vi.fn(), ground, stamps: (entries) => shown.push(entries) });

        auto.setScene(of);
        auto.touch(masks);

        return { auto, ground, done: auto.settleAsync(() => undefined), posted: () => FakeTerrainWorker.last?.posted.map((job) => job.update) ?? [] };
    }

    function forestAt(masks: MaskSet, x: number) {
        const [y, r] = [100, 20];

        paintWorldTargets(masks, [{ channel: 'forest', white: true, alpha: 1 }], [{ x, y, r }]);

        return [masks, { x0: x - r, y0: y - r, x1: x + r + 1, y1: y + r + 1 }, [worldSlot('forest').mask]] as const;
    }

    it('shows them without a job: the stamps and the ground the worker would have sent', async () => {
        const made = generated();

        const ready = open(made);

        await ready.done;

        expect(ready.posted()).toEqual([]);
        expect(shown).toEqual([made.scatter.stamps]);
        expect(made.scatter.stamps.count).toBeGreaterThan(100);

        const plain = open(made);

        expect(plain.posted()).toEqual(['full']);
        await FakeTerrainWorker.last.answer();
        await plain.done;

        expect(shown).toEqual([made.scatter.stamps, made.scatter.stamps]);

        for (let i = 0; i < 40; i++) expect(ready.ground.tint(i * 26, i * 18)).toEqual(plain.ground.tint(i * 26, i * 18));
    });

    it('gives them out once, and only to the look they were made for', () => {
        const { scene, masks, scatter } = generated();

        expect(takeScatter(scene, masks)).toBe(scatter);
        expect(takeScatter(scene, masks)).toBeNull();

        for (const other of [{ atlasTone: 'bright' as const }, { stampLook: 'schematic' as const }, { seed: 12 }, { worldScale: 4 as const }, { size: { w: 520, h: 360 } }]) {
            keepScatter({ scene, masks }, scatter);

            expect(takeScatter({ ...scene, ...other }, masks)).toBeNull();
        }
    });

    it('the first stroke brings the masks to the worker, its end only tiles', async () => {
        const made = generated();

        const { auto, done, posted } = open(made);

        await done;
        shown.length = 0;

        auto.touch(...forestAt(made.masks, 100));
        expect(posted()).toEqual(['full']);

        await FakeTerrainWorker.last.answer();
        expect(shown).toEqual([]);

        auto.touch(...forestAt(made.masks, 110));

        const settled = auto.settleAsync(() => undefined);

        await vi.waitFor(() => expect(posted()).toHaveLength(2));
        await FakeTerrainWorker.last.answer();
        await settled;

        expect(posted()).toEqual(['full', 'tiles']);
        expect(sameMasks(FakeTerrainWorker.last.runner.masks, made.masks)).toBe(true);
        expect(shown).toHaveLength(1);
    });
});
