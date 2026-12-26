// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { animLayersOf } from '../anim-layers';
import { MOVING_MATERIALS, type MovingMaterial } from '../moving-mask';

import { getMaterial, materialsFor, STAMP_CATALOG } from '@/lib/constants/terrain';
import { traceCanvases } from '@/lib/utils/canvas/__tests__/trace';
import { alphaGl, type Pixel } from '@/lib/utils/canvas/terrain/__tests__/helpers/alpha-gl';
import { bakeAnimMask } from '@/lib/utils/canvas/terrain/bake/bake';
import { PATH_FS } from '@/lib/utils/canvas/terrain/path-strokes';
import { createTerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { BODY_FS, LAYER_FS } from '@/lib/utils/canvas/terrain/shaders';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene, materialSlot } from '@/lib/utils/terrain/scene';
import { createTerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainScene } from '@/types/maps/terrain';

const encoded = vi.hoisted(() => ({ rgba: null as Uint8ClampedArray | null, w: 0, h: 0 }));

vi.mock('@/lib/utils/canvas/terrain/bake/png', () => ({
    encodeMaskPng: vi.fn(async (rgba: Uint8ClampedArray, w: number, h: number) => {
        Object.assign(encoded, { rgba, w, h });

        return new Blob(['x']);
    }),
}));

const W = 4;

const SIZE = { w: W, h: 2 };

const FULL = 255;

/** A painted pixel of this strength is only the shore of its water. */
const SHORE = 128;

interface Painting {
    base?: string;
    /** From the bottom to the top: the strength of each material in the cells of the first row. */
    layers?: [id: string, row: number[]][];
    path?: (at: Pixel) => number;
    stamp?: (at: Pixel) => number;
}

const none = () => 0;

async function bake({ base = 'grass', layers = [], path = none, stamp = none }: Painting): Promise<Partial<Record<MovingMaterial, number[]>> | null> {
    const gl = alphaGl((fs, at, { base: isBase, mask }) => {
        if (fs === PATH_FS) return path(at);

        if (fs.includes('uAtlas')) return stamp(at);

        if (isBase) return 1;

        if (fs === BODY_FS) return mask(at) === 1 ? 1 : 0;

        return fs === LAYER_FS ? mask(at) : NaN;
    });

    traceCanvases(() => gl);

    const scene: TerrainScene = {
        ...emptyScene('battle', SIZE, 'color', 1, base),
        materials: layers.map(([id]) => id),
        paths: path === none ? [] : [{ kind: 'wall', pts: [[0, 0], [4, 0]], w: 2 }],
    };

    const masks = createMaskSet(SIZE.w, SIZE.h, 2);

    layers.forEach(([, row], i) => {
        const slot = materialSlot(i);

        row.forEach((value, x) => (masks.data[slot.mask][x * 4 + slot.channel] = value));
    });

    const renderer = createTerrainRenderer(document.createElement('canvas'), createTerrainWorker())!;

    renderer.setScene(scene, new Map());

    if (stamp !== none) {
        const [type, def] = Object.entries(STAMP_CATALOG.color)[0];

        const images = new Map(def.variants.map((name) => [name, { name, width: 32, height: 32 } as unknown as TexImageSource]));

        renderer.setStamps([{ t: type, v: 0, x: 1, y: 0, s: 1, r: 0 }], images);
    }

    await renderer.prepareBake(masks);

    if (!(await bakeAnimMask(scene, masks, renderer))) return null;

    const { rgba, w, h } = encoded;

    return Object.fromEntries(
        animLayersOf({ rgba: rgba!, w, h }).map(({ id, alpha }) => [id, Array.from({ length: W }, (_, x) => alpha[x * 4 + 3])])
    );
}

const at = (x: number, a = 1) => (p: Pixel) => (p.x === x && p.y === 0 ? a : 0);

describe('what moves on a battle map', () => {
    beforeEach(() => {
        vi.stubGlobal('Worker', undefined);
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

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('a road painted over the river stands still, a river painted over the road moves', async () => {
        const river = [FULL, FULL, FULL, 0];

        const road = [0, FULL, 0, FULL];

        expect(await bake({ layers: [['water', river], ['dirt', road]] })).toEqual({ water: [255, 0, 255, 0] });
        expect(await bake({ layers: [['dirt', road], ['water', river]] })).toEqual({ water: [255, 255, 255, 0] });
    });

    it('a half-transparent edge above the water leaves its share', async () => {
        expect(await bake({ layers: [['water', [FULL, FULL, FULL, FULL]], ['dirt', [0, 51, 204, FULL]]] })).toEqual({ water: [255, 204, 51, 0] });
    });

    it('stamps and paths stay above the water', async () => {
        const layers: Painting['layers'] = [['water', [FULL, FULL, FULL, FULL]]];

        expect(await bake({ layers, stamp: at(1) })).toEqual({ water: [255, 0, 255, 255] });
        expect(await bake({ layers, path: at(2) })).toEqual({ water: [255, 255, 0, 255] });
        expect(await bake({ layers, stamp: at(0, 0.6) })).toEqual({ water: [102, 255, 255, 255] });
    });

    it('the painted shore stays as it is painted', async () => {
        expect(await bake({ layers: [['water', [SHORE, FULL, SHORE, 0]]] })).toEqual({ water: [0, 255, 0, 0] });
    });

    it('each water and the lava have a layer of their own, the upper one hides the lower', async () => {
        expect(
            await bake({
                layers: [
                    ['water', [FULL, FULL, 0, 0]],
                    ['deep-water', [0, FULL, 0, 0]],
                    ['lava', [0, 0, FULL, 0]],
                    ['shallow-water', [0, 0, 0, FULL]],
                ],
            })
        ).toEqual({
            'deep-water': [0, 255, 0, 0],
            water: [255, 0, 0, 0],
            lava: [0, 0, 255, 0],
            'shallow-water': [0, 0, 0, 255],
        });
    });

    it('water or lava as the ground of the map moves where nothing covers it', async () => {
        expect(await bake({ base: 'deep-water', layers: [['grass', [FULL, 0, 0, FULL]]] })).toEqual({ 'deep-water': [0, 255, 255, 0] });
        expect(await bake({ base: 'lava', layers: [['water', [FULL, 0, 0, 0]]], stamp: at(3) })).toEqual({ lava: [0, 255, 255, 0], water: [255, 0, 0, 0] });
    });

    it('has no mask when nothing on the map moves', async () => {
        expect(await bake({ layers: [['dirt', [FULL, 0, 0, 0]]] })).toBeNull();
        expect(await bake({ layers: [['water', [FULL, 0, 0, 0]], ['dirt', [FULL, 0, 0, 0]]] })).toBeNull();
    });

    it('knows every material of a battle map that moves', () => {
        const moving = materialsFor('battle').flatMap(({ id, anim }) => (anim ? [id] : []));

        expect(moving.sort()).toEqual([...MOVING_MATERIALS].sort());
    });
});

describe('the layers of a mask', () => {
    it('every material moves with its own texture, speed, size and wash', () => {
        const rgba = new Uint8ClampedArray([9, 8, 7, 254, 6, 0, 0, 254]);

        const layers = animLayersOf({ rgba, w: 1, h: 2 });

        expect(layers.map(({ id }) => id)).toEqual(['deep-water', 'water', 'lava', 'shallow-water']);

        for (const { id, material, paint } of layers) {
            const { look, anim } = getMaterial(id);

            expect(material).toMatchObject({ texture: look.color.texture, animation: anim });
            expect(paint).toMatchObject({ wash: look.color.wash ?? 0.3, repeat: 1 / 16 });
        }

        const [deep, water] = layers;

        expect(deep.paint?.color).not.toEqual(water.paint?.color);
    });

    it('a mask saved before keeps one layer for all its water and one for its lava', () => {
        const rgba = new Uint8ClampedArray([200, 200, 0, 255, 90, 0, 90, 255]);

        const layers = animLayersOf({ rgba, w: 2, h: 1 });

        expect(layers.map(({ id, material }) => [id, material.key])).toEqual([['water', 'water-shallow-1'], ['lava', 'lava-1']]);
        expect(layers[0].alpha[3]).toBe(200);
        expect(layers[1].alpha[7]).toBe(90);
        expect(layers[0].paint).toBeUndefined();
    });
});
