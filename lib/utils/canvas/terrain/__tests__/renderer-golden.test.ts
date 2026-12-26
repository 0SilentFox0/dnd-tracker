// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createTerrainRenderer, type TerrainRenderer } from '../renderer';

import { SETTLEMENT_TEXTURE_FILES } from '@/lib/constants/terrain/settlement';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { WORLD_TEXTURE_FILES, worldSlot } from '@/lib/constants/terrain/world-channels';
import { createTrace, digestOf, type Golden, traceCanvases, tracingGl } from '@/lib/utils/canvas/__tests__/trace';
import type { LocationGenParams } from '@/lib/utils/terrain/generate/settlement/params';
import { generateLocationScene } from '@/lib/utils/terrain/generate/settlement/scene';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';
import { emptyWorldScene, worldMaskSet } from '@/lib/utils/terrain/world/scene';
import { createTerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainScene, TerrainStamp, TerrainStyle } from '@/types/maps/terrain';

const image = (name: string, w = 64, h = 64) => ({ name, width: w, height: h }) as unknown as TexImageSource;

const imagesOf = (names: readonly string[]) => new Map(names.map((name, i) => [name, image(name, 40 + (i % 7) * 9, 36 + (i % 5) * 11)]));

const catalogImages = (style: TerrainStyle) => imagesOf(Object.values(STAMP_CATALOG[style]).flatMap((def) => def.variants));

function play(size = { w: 640, h: 400 }) {
    const trace = createTrace();

    const steps: Record<string, Golden> = {};

    const gl = tracingGl(trace.write);

    traceCanvases(() => gl);

    const canvas = document.createElement('canvas');

    canvas.width = size.w;
    canvas.height = size.h;

    const renderer = createTerrainRenderer(canvas, createTerrainWorker())!;

    return {
        renderer,
        steps,
        step(name: string, run: (r: TerrainRenderer) => unknown = () => undefined) {
            run(renderer);
            steps[name] = trace.cut();
        },
        dispose() {
            renderer.dispose();
            vi.advanceTimersByTime(1000);
            steps.dispose = trace.cut(true);
        },
    };
}

const view = { x: 12, y: 8, zoom: 0.9 };

function fill(masks: MaskSet, slot: { mask: number; channel: number }, x0: number, y0: number, x1: number, y1: number, value = 255) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) masks.data[slot.mask][(y * masks.w + x) * 4 + slot.channel] = value;
}

function world(style: TerrainStyle, patch: Partial<TerrainScene> = {}) {
    const scene: TerrainScene = {
        ...emptyWorldScene({ w: 600, h: 400 }, style, 11),
        paths: [
            { kind: 'river', pts: [[60, 40], [140, 120], [240, 180], [330, 300]], w: 6 },
            { kind: 'road', pts: [[80, 300], [200, 260], [300, 220]], w: 5 },
            { kind: 'road', pts: [[300, 220], [420, 200]], w: 5, style: 'trail' },
        ],
        labels: [{ text: 'Ashan', x: 200, y: 150, size: 24 }],
        ...patch,
    };

    const types = Object.keys(STAMP_CATALOG[style]);

    scene.stamps = [0, 3, 9, 14, 20, 27].map((i, n): TerrainStamp => ({ t: types[i % types.length], v: n, x: 90 + n * 60, y: 90 + n * 35, s: 1, r: n * 0.1, ...(n % 2 ? { f: true as const } : {}), hue: n * 6 }));

    const masks = worldMaskSet(scene.size);

    const at = (kx: number) => Math.round(masks.w * kx);

    const h = masks.h;

    fill(masks, worldSlot('land'), at(0.1), Math.round(h * 0.1), at(0.9), Math.round(h * 0.9));
    fill(masks, worldSlot('forest'), at(0.15), Math.round(h * 0.2), at(0.35), Math.round(h * 0.5));
    fill(masks, worldSlot('mount'), at(0.4), Math.round(h * 0.2), at(0.55), Math.round(h * 0.4));
    fill(masks, worldSlot('snow'), at(0.4), Math.round(h * 0.1), at(0.7), Math.round(h * 0.25));
    fill(masks, worldSlot('desert'), at(0.6), Math.round(h * 0.5), at(0.85), Math.round(h * 0.85));

    return { scene, masks };
}

const textures = imagesOf(WORLD_TEXTURE_FILES);

describe('terrain renderer: golden calls', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
        // without a worker every scatter runs at once on the main thread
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
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    for (const [name, style, patch] of [
        ['painted', 'color', {}],
        ['bright', 'color', { atlasTone: 'bright' }],
        ['schematic, scale 4', 'color', { stampLook: 'schematic', worldScale: 4 }],
        ['parchment', 'ink', {}],
    ] as [string, TerrainStyle, Partial<TerrainScene>][]) {
        it(`world, ${name}`, () => {
            const { scene, masks } = world(style, patch);

            const images = catalogImages(style);

            const { renderer, step, steps, dispose } = play();

            step('create');
            step('draw before a scene', (r) => r.draw(view));
            step('scene', (r) => r.setScene(scene, textures));
            step('draw without masks', (r) => r.draw(view, 1));
            step('masks', (r) => r.uploadMasks(masks));
            step('stamps', (r) => r.setStamps(scene.stamps, images));
            step('first frame', (r) => r.draw(view, 2));
            step('settle', (r) => r.settle());
            step('settled frame', (r) => r.draw(view, 3));
            step('same frame again', (r) => r.draw(view, 3));
            fill(masks, worldSlot('forest'), 20, 20, 60, 50);
            step('stroke', (r) => r.uploadMasks(masks, { x0: 20, y0: 20, x1: 60, y1: 50 }, [worldSlot('forest').mask]));
            step('stroke frame', (r) => r.draw(view, 4));
            step('stroke settled', (r) => {
                r.settle();
                r.draw(view, 5);
            });
            step('new stamps', (r) => {
                r.setStamps(scene.stamps.slice(0, 2), images);
                r.draw(view, 6);
            });
            step('new paths', (r) => {
                r.setScene({ ...scene, paths: scene.paths.slice(1) }, new Map());
                r.draw({ x: 100, y: 50, zoom: 3 }, 7);
            });
            step('other tone', (r) => {
                r.setScene({ ...scene, atlasTone: patch.atlasTone === 'bright' ? 'inkarnate' : 'bright' }, new Map());
                r.draw(view, 8);
            });
            step('other style', (r) => {
                r.setScene({ ...scene, style: style === 'ink' ? 'color' : 'ink' }, new Map());
                r.settle();
                r.draw(view, 9);
            });
            step('pixels', (r) => r.readPixels(150, 101));
            step('ground', (r) => void (steps.groundPoint = { calls: 0, digest: digestOf(r.groundPoint({ x: 120, y: 90 })) }));
            expect(renderer.animated).toBe(true);
            step('one corner of masks of another size', (r) => {
                const w = masks.w >> 1;

                const h = masks.h >> 1;

                r.uploadMasks({ w, h, data: masks.data.map((d) => d.slice(0, w * h * 4)) }, { x0: 0, y0: 0, x1: 4, y1: 4 });
                r.settle();
                r.draw(view, 10);
            });
            dispose();

            expect(steps).toMatchSnapshot();
        });
    }

    it('world: waiting for the view on screen uploads nothing, the stamps come whole with their frame', async () => {
        const { scene, masks } = world('color');

        const { renderer, step, steps, dispose } = play();

        renderer.setScene(scene, textures);
        renderer.uploadMasks(masks);
        renderer.setStamps(scene.stamps, catalogImages('color'));
        renderer.settle();
        step('before');

        await renderer.painted();
        step('painted');

        expect(steps.painted.calls).toBe(0);
        dispose();
    });

    it('world: a bake derives everything anew', async () => {
        const { scene, masks } = world('color');

        const { renderer, step, steps } = play();

        renderer.setScene(scene, textures);
        renderer.uploadMasks(masks);
        renderer.setStamps(scene.stamps, catalogImages('color'));
        renderer.settle();
        renderer.draw(view);
        step('opened');
        await renderer.prepareBake(masks);
        step('prepared');
        step('baked', (r) => r.readPixels(60, 40, { anim: false, time: 2 }));

        const other = world('color').masks;

        await renderer.prepareBake(other);
        step('prepared with another mask set');
        step('baked again', (r) => r.readPixels(60, 40));
        expect([renderer.hasMasks(masks), renderer.hasMasks(other)]).toEqual([false, true]);

        expect(steps).toMatchSnapshot();
    });

    const LOCATION: LocationGenParams = { kind: 'town', size: 'small', wall: true, river: true, coast: false, terrainOnly: false };

    for (const [name, style, params, patch] of [
        ['painted village', 'color', { kind: 'village' }, {}],
        ['schematic city by the sea', 'color', { kind: 'city', coast: true }, { stampLook: 'schematic' }],
        ['parchment town', 'ink', {}, {}],
    ] as [string, TerrainStyle, Partial<LocationGenParams>, Partial<TerrainScene>][]) {
        it(`location, ${name}`, () => {
            const made = generateLocationScene({ seed: 5, size: { w: 1024, h: 730 }, style }, { ...LOCATION, ...params }, {
                prefix: Array(14).fill('Oak'),
                suffix: Array(5).fill('ford'),
                subtitle: 'by the river',
            });

            const scene: TerrainScene = { ...made.scene, ...patch };

            const { masks } = made;

            const settlement = scene.settlement!;

            const files = Object.entries(STAMP_CATALOG[style]).flatMap(([cat, def]) => (cat.startsWith('st-') ? def.variants : []));

            const { renderer, step, steps, dispose } = play();

            const near = { x: 200, y: 150, zoom: 4 };

            renderer.setSettlementLabels({ north: 'N' });
            step('create');
            step('scene', (r) => r.setScene(scene, imagesOf([...Object.keys(SETTLEMENT_TEXTURE_FILES), ...files])));
            step('masks', (r) => r.uploadMasks(masks));
            step('first frame', (r) => r.draw(view, 1));
            step('same frame later', (r) => r.draw(view, 2));
            step('zoomed frame', (r) => r.draw(near, 3));
            step('moved before it got sharp', (r) => {
                vi.advanceTimersByTime(100);
                r.draw({ ...near, x: 210 }, 4);
                vi.advanceTimersByTime(100);
            });
            step('sharp window', () => vi.advanceTimersByTime(100));
            step('sharp frame', (r) => r.draw({ ...near, x: 210 }, 5));
            step('fewer houses', (r) => {
                r.setScene({ ...scene, settlement: { ...settlement, houses: settlement.houses.slice(3) } }, new Map());
                r.draw({ ...near, x: 210 }, 6);
                vi.advanceTimersByTime(200);
            });
            step('no roads', (r) => {
                r.setScene({ ...scene, settlement: { ...settlement, roads: [] } }, new Map());
                r.draw(view, 7);
            });
            step('new label', (r) => {
                r.setSettlementLabels({ north: 'NN' });
                r.draw(view, 8);
            });
            step('painted ground', (r) => {
                r.setScene({ ...scene, materials: ['dirt', 'water'] }, new Map());
                fill(masks, { mask: 0, channel: 0 }, 10, 10, 60, 40);
                fill(masks, { mask: 0, channel: 1 }, 50, 10, 90, 40);
                r.uploadMasks(masks);
                r.draw(view, 9);
            });
            step('painted ground settled', (r) => {
                r.settle();
                r.draw(view, 10);
            });
            step('pixels', (r) => r.readPixels(300, 214));
            steps.topAlpha = { calls: 0, digest: digestOf(renderer.settlementBake().topAlpha) };
            step('without a settlement', (r) => {
                r.setScene({ ...scene, settlement: undefined }, new Map());
                r.draw(near, 11);
            });
            step('with it again', (r) => {
                r.setScene(scene, new Map());
                r.draw(view, 12);
            });
            step('another river', (r) => {
                r.setScene({ ...scene, settlement: { ...settlement, river: null } }, new Map());
                r.draw(view, 13);
            });
            dispose();

            expect(steps).toMatchSnapshot();
        });
    }

    for (const style of ['color', 'ink'] as const) {
        it(`battle, ${style}`, () => {
            const scene: TerrainScene = {
                ...emptyScene('battle', { w: 320, h: 256 }, style, 3, 'grass'),
                materials: ['dirt', 'water', 'stone', 'deep-water', 'snow'],
                paths: [{ kind: 'wall', pts: [[10, 10], [200, 40]], w: 6 }],
                battle: { cols: 10, rows: 8 } as TerrainScene['battle'],
            };

            const masks = createMaskSet(80, 64, 2);

            fill(masks, { mask: 0, channel: 0 }, 5, 5, 30, 30);
            fill(masks, { mask: 1, channel: 0 }, 30, 20, 60, 50);

            const types = Object.keys(STAMP_CATALOG[style]);

            const stamps = [1, 5].map((i): TerrainStamp => ({ t: types[i % types.length], v: i, x: i * 40, y: i * 30, s: 1.5, r: 0.4 }));

            const { step, steps, dispose } = play();

            step('create');
            step('scene', (r) => r.setScene(scene, imagesOf(['a', 'b'])));
            step('draw without masks', (r) => r.draw(view));
            step('masks', (r) => {
                r.uploadMasks(masks);
                r.draw(view);
            });
            step('stamps', (r) => {
                r.setStamps(stamps, catalogImages(style));
                r.draw(view);
            });
            step('one mask', (r) => {
                r.uploadMasks(masks, { x0: 5, y0: 5, x1: 9, y1: 9 }, [1]);
                r.settle();
                r.draw(view);
            });
            step('pixels', (r) => r.readPixels(33, 27));
            dispose();

            expect(steps).toMatchSnapshot();
        });
    }
});
