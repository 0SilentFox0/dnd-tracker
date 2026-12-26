// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createTerrainRenderer } from '../renderer';

import { buildStampBatch } from '@/lib/utils/canvas/terrain/stamps/batch';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';
import { scatterAutoStamps } from '@/lib/utils/terrain/world/stamps/auto-stamps';
import { FakeTerrainWorker, stubTerrainWorker } from '@/lib/workers/__tests__/fake-terrain-worker';
import { createTerrainWorker, type TerrainWorker } from '@/lib/workers/terrain-client';

const pass = vi.hoisted(() => ({
    setTone: vi.fn(),
    setTextures: vi.fn(),
    markMasksDirty: vi.fn(),
    settleRelief: vi.fn(),
    drawBase: vi.fn(),
    drawFx: vi.fn(),
    bindLift: vi.fn(),
    texture: vi.fn(),
    fields: vi.fn(),
    dispose: vi.fn(),
}));

vi.mock('@/lib/utils/canvas/terrain/world/pass', () => ({ createWorldPass: () => pass }));

vi.mock('@/lib/utils/canvas/terrain/world/scatter/sprites', async (original) => ({
    ...(await original<typeof import('@/lib/utils/canvas/terrain/world/scatter/sprites')>()),
    makeWorldSprites: () => new Map(),
}));

vi.mock('@/lib/utils/canvas/terrain/stamps/batch', async (original) => ({
    ...(await original<typeof import('@/lib/utils/canvas/terrain/stamps/batch')>()),
    buildStampBatch: vi.fn(() => ({ change: { added: [] }, data: new Float32Array(0), count: 0 })),
}));

const scene = { ...emptyWorldScene({ w: 520, h: 360 }, 'color', 5), stampLook: 'schematic' as const };

function setup(worker: TerrainWorker = createTerrainWorker()) {
    const texImage2D = vi.fn();

    const texSubImage2D = vi.fn();

    const special: Record<string, unknown> = {
        texImage2D,
        texSubImage2D,
        isContextLost: () => false,
        isProgram: () => true,
        getParameter: () => 4096,
        getShaderParameter: () => true,
        getProgramParameter: () => true,
    };

    const gl = new Proxy({} as Record<string, unknown>, {
        get: (_target, key: string) =>
            special[key] ?? (/^[A-Z0-9_]+$/.test(key) ? 1 : () => (key.startsWith('create') ? {} : undefined)),
    });

    const canvas = { width: 8, height: 8, getContext: () => gl } as unknown as HTMLCanvasElement;

    const renderer = createTerrainRenderer(canvas, worker)!;

    const masks = createMaskSet(130, 90, 8);

    // land everywhere, forest on the left
    for (let i = 0; i < 130 * 90; i++) {
        masks.data[0][i * 4] = 255;

        if (i % 130 < 60) masks.data[0][i * 4 + 1] = 255;
    }

    renderer.setScene(scene, new Map());
    renderer.uploadMasks(masks);

    const maskUploads = () => {
        const whole = texImage2D.mock.calls.filter((call) => call[3] === 130 && call[4] === 90).length;

        texImage2D.mockClear();

        return whole;
    };

    return { renderer, masks, maskUploads, texSubImage2D };
}

describe('terrain renderer: masks of a world', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        stubTerrainWorker(vi.stubGlobal);
        vi.stubGlobal(
            'ImageData',
            class {
                constructor(
                    readonly data: Uint8ClampedArray,
                    readonly width: number,
                    readonly height: number
                ) {}
            }
        );
    });

    afterEach(() => vi.unstubAllGlobals());

    /** Places of the shown stamps in the order of the scatter. */
    const autoNames = () => {
        const auto = vi.mocked(buildStampBatch).mock.lastCall?.[3];

        return auto && Array.from(auto.order, (at, row) => ({ at, p: [auto.x[row], auto.y[row]] })).sort((a, b) => a.at - b.at).map(({ p }) => p);
    };

    const expected = (masks: ReturnType<typeof createMaskSet>) =>
        scatterAutoStamps(masks, scene.size, scene.seed, 'color', { worldScale: 1, look: 'schematic' }).filter((a) => a.kind !== 'mount').map(({ x, y }) => [x, y]);

    it('a bake uploads the whole set and derives everything again, but takes the last scatter', async () => {
        const { renderer, masks, maskUploads } = setup();

        const opened = renderer.settleAsync(() => undefined);

        await FakeTerrainWorker.last.answer();
        await opened;
        renderer.draw({ x: 0, y: 0, zoom: 1 });

        expect(maskUploads()).toBe(8);

        pass.markMasksDirty.mockClear();
        pass.settleRelief.mockClear();
        vi.mocked(buildStampBatch).mockClear();

        await renderer.prepareBake(masks);
        renderer.readPixels(16, 16);

        expect(maskUploads()).toBe(8);
        expect(pass.markMasksDirty.mock.calls).toEqual([[]]);
        expect(pass.settleRelief).toHaveBeenCalled();
        expect(buildStampBatch).toHaveBeenCalledTimes(1);
        expect(autoNames()).toEqual(expected(masks));
        expect(autoNames()?.length).toBeGreaterThan(0);
        expect(FakeTerrainWorker.last.posted).toHaveLength(1);
    });

    it('a bake right after an edit waits for its stamps', async () => {
        const { renderer, masks, texSubImage2D } = setup();

        const opened = renderer.settleAsync(() => undefined);

        await FakeTerrainWorker.last.answer();
        await opened;
        renderer.draw({ x: 0, y: 0, zoom: 1 });

        masks.data[0].fill(0);
        renderer.uploadMasks(masks, { x0: 0, y0: 0, x1: 130, y1: 90 }, [0]);
        renderer.draw({ x: 0, y: 0, zoom: 1 });

        expect(texSubImage2D).toHaveBeenCalledTimes(1);

        const ready = renderer.prepareBake(masks);

        await FakeTerrainWorker.last.answer();
        await ready;
        renderer.readPixels(16, 16);

        expect(FakeTerrainWorker.last.posted.map((p) => p.update)).toEqual(['full', 'tiles']);
        expect(autoNames()).toEqual([]);
    });

    it('leaves the worker to its owner', () => {
        const { renderer } = setup();

        void renderer.settleAsync(() => undefined);
        renderer.dispose();

        expect(FakeTerrainWorker.last.terminated).toBe(false);
    });
});
