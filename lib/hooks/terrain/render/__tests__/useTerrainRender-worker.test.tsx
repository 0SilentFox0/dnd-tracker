// @vitest-environment happy-dom
import { useEffect } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTerrainRender } from '../useTerrainRender';

import { WORLD_CHANNELS } from '@/lib/constants/terrain/world-channels';
import { useTerrainEditor } from '@/lib/hooks/terrain/editor/useTerrainEditor';
import { createTerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { createAutoScatter } from '@/lib/utils/canvas/terrain/world/scatter/auto-scatter';
import { mulberry32 } from '@/lib/utils/common/rng';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { paintWorldTargets } from '@/lib/utils/terrain/world/brush';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';
import { FakeTerrainWorker, sameMasks, stubTerrainWorker } from '@/lib/workers/__tests__/fake-terrain-worker';
import { createTerrainWorker } from '@/lib/workers/terrain-client';

vi.mock('@/lib/utils/canvas/terrain/renderer', () => ({ createTerrainRenderer: vi.fn() }));

vi.mock('@/lib/utils/common/browser/image-decode', () => ({ loadImage: () => Promise.reject(new Error('no network')) }));

const MASK = { w: 150, h: 100 };

const scene = { ...emptyWorldScene({ w: 600, h: 400 }, 'color', 3), stampLook: 'schematic' as const };

/** The renderer without its GPU part: the masks reach the scatter the way the real one passes them on. */
function scatterOnlyRenderer() {
    const worker = createTerrainWorker();

    const auto = createAutoScatter(worker, { settled: () => undefined, ground: { expect: () => undefined, take: () => undefined, reset: () => undefined }, stamps: () => undefined });

    let current: MaskSet | null = null;

    return {
        warm: () => Promise.resolve(),
        setScene: auto.setScene,
        setSettlementLabels: () => undefined,
        setStamps: () => undefined,
        uploadMasks: (set: MaskSet, ...change: [never?, never?]) => {
            current = set;
            auto.touch(set, ...change);
        },
        hasMasks: (set: MaskSet) => current === set,
        painted: () => Promise.resolve(),
        settleAsync: auto.settleAsync,
        draw: () => undefined,
        animated: false,
        lost: false,
        dispose() {
            auto.dispose();
            worker.dispose();
        },
    };
}

const drain = async () => {
    while (await FakeTerrainWorker.last.answer());
};

describe('the masks of the worker follow the editor', () => {
    beforeEach(() => {
        stubTerrainWorker(vi.stubGlobal);
        vi.stubGlobal('requestAnimationFrame', () => 1);
        vi.mocked(createTerrainRenderer).mockImplementation(scatterOnlyRenderer as never);
    });

    afterEach(() => vi.unstubAllGlobals());

    const open = async () => {
        const masks = createMaskSet(MASK.w, MASK.h, 8);

        const canvas = { current: document.createElement('canvas') };

        const hook = renderHook(() => {
            const render = useTerrainRender(canvas, masks);

            const editor = useTerrainEditor({
                scene,
                masks,
                mode: 'world',
                onMasksChanged: (dirty, touched) => render.redraw(scene, dirty, false, false, touched),
            });

            const { syncScene } = render;

            useEffect(() => syncScene(scene), [syncScene]);

            return { render, editor };
        });

        await act(() => new Promise((done) => setTimeout(done, 20)));
        await act(drain);

        return { ...hook, masks };
    };

    it.each([1, 2, 3, 4])('through a random run of strokes, undo, redo and worker crashes (seed %i)', async (seed) => {
        const { result, masks, unmount } = await open();

        const rng = mulberry32(seed);

        const int = (n: number) => Math.floor(rng() * n);

        const point = () => ({ x: int(600), y: int(400) });

        const paint = () => {
            const edit = result.current.editor.api.beginMaskEdit();

            for (let i = 0; i <= int(4); i++) {
                const [x, y, r] = [int(MASK.w), int(MASK.h), 3 + int(25)];

                const index = int(WORLD_CHANNELS.length);

                edit.write(
                    { x0: x - r, y0: y - r, x1: x + r + 2, y1: y + r + 2 },
                    (set) => paintWorldTargets(set, [{ channel: WORLD_CHANNELS[index], white: rng() > 0.3, alpha: 0.7 }], [{ x, y, r }]),
                    [index >> 2]
                );
            }

            edit.commit();
        };

        const erase = () => {
            const { pointer } = result.current.editor;

            pointer.down(point());
            pointer.move(point());
            pointer.up(point());
        };

        act(() => result.current.editor.setTool('eraser'));

        const used = new Set<string>();

        let compared = 0;

        for (let step = 0; step < 60; step++) {
            const roll = rng();

            await act(async () => {
                if (roll < 0.45) paint();
                else if (roll < 0.55) erase();
                else if (roll < 0.8) result.current.editor.undo();
                else result.current.editor.redo();

                result.current.render.settle();

                const { posted, inbox } = FakeTerrainWorker.last;

                // a restarted worker that crashes before its first answer is given up on
                if (rng() < 0.1 && posted.length > inbox.length) FakeTerrainWorker.last.crash();

                if (rng() < 0.4) await FakeTerrainWorker.last.answer();

                if (rng() < 0.3) await drain();
            });

            for (const { update } of FakeTerrainWorker.last.posted) if (update) used.add(update);

            if (FakeTerrainWorker.last.inbox.length > 0 || FakeTerrainWorker.last.terminated) continue;

            compared++;
            expect(sameMasks(FakeTerrainWorker.last.runner.masks, masks), `step ${step}`).toBe(true);
        }

        act(() => {
            paint();
            result.current.render.settle();
        });
        await act(drain);

        expect(sameMasks(FakeTerrainWorker.last.runner.masks, masks)).toBe(true);
        expect(compared).toBeGreaterThan(10);
        expect([...used].sort()).toEqual(['full', 'tiles']);

        unmount();

        expect(FakeTerrainWorker.all.every((w) => w.terminated)).toBe(true);
    });
});
