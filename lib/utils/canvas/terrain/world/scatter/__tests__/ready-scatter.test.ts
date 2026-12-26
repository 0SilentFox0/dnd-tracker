import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { scatterColumns } from '../auto-entries';
import { type AutoScatter, createAutoScatter } from '../auto-scatter';
import { keepScatter, takeScatter } from '../ready-scatter';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import type { AutoColumns } from '@/lib/utils/canvas/terrain/stamps/auto-columns';
import { createGroundSampler } from '@/lib/utils/canvas/terrain/world/scatter/ground-sample';
import { scatterParamsOf } from '@/lib/utils/canvas/terrain/world/scatter/key';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { applyDiff, finishPatch, snapshotTiles } from '@/lib/utils/terrain/mask/tiles';
import { paintWorldTargets } from '@/lib/utils/terrain/world/brush';
import { FakeTerrainWorker, sameMasks, stubTerrainWorker } from '@/lib/workers/__tests__/fake-terrain-worker';
import { createTerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainJobResults } from '@/lib/workers/terrain-jobs';
import { createTerrainRunner } from '@/lib/workers/terrain-runner';
import type { TerrainScene } from '@/types/maps/terrain';

const SIZE = { w: 1040, h: 720 };

function generated() {
    const made = createTerrainRunner().run({ kind: 'generate', req: { seed: 11, size: SIZE, style: 'color', extra: { worldScale: 3 } } }) as TerrainJobResults['generate'];

    keepScatter(made, made.scatter);

    return made;
}

describe('a map that comes with its stamps', () => {
    let shown: AutoColumns[];

    beforeEach(() => {
        stubTerrainWorker(vi.stubGlobal);
        shown = [];
    });

    afterEach(() => vi.unstubAllGlobals());

    function editor({ scene, masks }: ReturnType<typeof generated>) {
        const ground = createGroundSampler(() => scene, () => masks);

        const auto = createAutoScatter(createTerrainWorker(), { settled: vi.fn(), ground, stamps: (entries) => shown.push(entries) });

        return { auto, ground, posted: () => FakeTerrainWorker.last?.posted.map((job) => job.update) ?? [] };
    }

    function open(made: ReturnType<typeof generated>) {
        const { auto, ...rest } = editor(made);

        auto.setScene(made.scene);
        auto.touch(made.masks);

        return { auto, ...rest, done: auto.settleAsync(() => undefined) };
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

    describe('edited while its pictures are still loading', () => {
        const BRIGHT = { atlasTone: 'bright' } as const;

        const LAND = [worldSlot('land').mask];

        /** Cuts a lake into the land. */
        function lakeAt(masks: MaskSet, x: number) {
            const [y, r] = [340, 60];

            const rect = { x0: x - r, y0: y - r, x1: x + r + 1, y1: y + r + 1 };

            const patch = snapshotTiles(masks, rect, LAND);

            paintWorldTargets(masks, [{ channel: 'land', white: false, alpha: 1 }], [{ x, y, r }]);

            return { edit: [masks, rect, LAND] as const, diff: finishPatch(masks, patch) };
        }

        type Change = (auto: AutoScatter, made: ReturnType<typeof generated>) => TerrainScene;

        const stroke: Change = (auto, { scene, masks }) => {
            auto.touch(...lakeAt(masks, 400).edit);

            return scene;
        };

        const strokeTakenBack: Change = (auto, made) => {
            stroke(auto, made);

            const { edit, diff } = lakeAt(made.masks, 600);

            auto.touch(...edit);
            applyDiff(made.masks, diff, 'undo');
            auto.touch(...edit);

            return made.scene;
        };

        const tone: Change = (auto, { scene, masks }) => {
            auto.touch(masks);

            return { ...scene, ...BRIGHT };
        };

        const strokeAndTone: Change = (auto, made) => ({ ...stroke(auto, made), ...BRIGHT });

        describe.each([
            ['on the screen', (auto: AutoScatter) => auto.settleAsync(() => undefined)],
            ['in the saved picture', (auto: AutoScatter) => auto.renew()],
        ])('%s the stamps are those of the map as it is', (_, settle) => {
            it.each([
                ['a stroke', stroke],
                ['two strokes, one taken back', strokeTakenBack],
                ['another tone', tone],
                ['a stroke and another tone', strokeAndTone],
            ])('%s', async (_name, change) => {
                const made = generated();

                const { auto, posted } = editor(made);

                const scene = change(auto, made);

                auto.setScene(scene);

                const done = settle(auto);

                if (posted().length > 0) await FakeTerrainWorker.last.answer();

                await done;

                const right = scatterColumns(made.masks, scatterParamsOf(scene));

                expect(right).not.toEqual(made.scatter.stamps);
                expect(shown.at(-1)?.count).toBe(right.count);
                expect(shown.at(-1)).toEqual(right);
            });
        });

        it('a stroke during the scatter of another tone asks for nothing more', async () => {
            const made = generated();

            const { auto, done, posted } = open(made);

            await done;
            auto.setScene({ ...made.scene, ...BRIGHT });
            shown.length = 0;

            const toned = auto.settleAsync(() => undefined);

            auto.touch(...lakeAt(made.masks, 400).edit);
            await FakeTerrainWorker.last.answer();
            await toned;

            expect(posted()).toEqual(['full']);
            expect(shown).toHaveLength(1);
        });
    });
});
