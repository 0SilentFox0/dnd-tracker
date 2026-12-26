// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NO_AUTO_STAMPS, packAutoStamps } from '../auto-columns';
import { STAMP_STRIDE } from '../instance-row';

import { STAMP_CATALOG, stampImage } from '@/lib/constants/terrain/stamps';
import { createStampAtlas, drawSheet, drawSheetInParts } from '@/lib/utils/canvas/terrain/stamps/atlas';
import { buildStampBatch, createStampCache, type StampBatch } from '@/lib/utils/canvas/terrain/stamps/batch';
import { createStampLayer } from '@/lib/utils/canvas/terrain/stamps/layer';
import type { StampProgram } from '@/lib/utils/canvas/terrain/stamps/program';
import type { GroundSampler } from '@/lib/utils/canvas/terrain/world/scatter/ground-sample';
import { autoStampName } from '@/lib/utils/canvas/terrain/world/scatter/sprites';
import { mulberry32 } from '@/lib/utils/common/rng';
import { emptyScene } from '@/lib/utils/terrain/scene';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';
import type { TerrainScene, TerrainStamp } from '@/types/maps/terrain';

type Drawn = { src: { file: string }; x: number; y: number; w: number; h: number };

const drawn = new WeakMap<HTMLCanvasElement, Drawn[]>();

const files = Object.values(STAMP_CATALOG.color).flatMap((def) => def.variants);

const images = new Map(files.map((file, i) => [file, { file, width: 120 + (i % 7) * 40, height: 100 + (i % 5) * 45 } as unknown as TexImageSource]));

const types = Object.keys(STAMP_CATALOG.color).filter((t) => STAMP_CATALOG.color[t].variants.length > 0);

const randomStamp = (rnd: () => number, from: readonly string[] = types): TerrainStamp => ({
    t: from[Math.floor(rnd() * from.length)],
    v: Math.floor(rnd() * 6),
    x: rnd() * 1536,
    y: rnd() * 1024,
    s: 0.2 + rnd(),
    r: 0,
    hue: Math.round(rnd() * 100),
    ...(rnd() < 0.5 && { f: true as const }),
});

/** The texture as the GPU would hold it after every upload of the batches. */
function sheet() {
    let held: Drawn[] = [];

    return {
        take({ change }: StampBatch) {
            if (change.whole) held = [...(drawn.get(drawSheet(change.whole)) ?? [])];

            for (const { canvas, x, y } of change.added) held.push(...(drawn.get(canvas) ?? []).map((d) => ({ ...d, x: d.x + x, y: d.y + y })));
        },
        /** What the batch shows: place and colours of each instance and the picture its texels come from. */
        read({ data, count, atlas: { size } }: StampBatch) {
            return Array.from({ length: count }, (_, i) => {
                const at = i * STAMP_STRIDE;

                const [x, y, x1, y1] = [0, 1, 2, 3].map((k) => Math.round(data[at + 8 + k] * (k % 2 ? size.h : size.w)));

                const hit = held.filter((d) => d.x === x && d.y === y && d.w === x1 - x && d.h === y1 - y);

                expect(held.filter((d) => d.x < x1 && x < d.x + d.w && d.y < y1 && y < d.y + d.h), 'pictures never overlap').toHaveLength(1);

                return [...data.slice(at, at + 8), hit[0]?.src.file, x1 - x, y1 - y, ...data.slice(at + 12, at + STAMP_STRIDE)];
            });
        },
    };
}

beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
        const list: Drawn[] = [];

        drawn.set(this, list);

        const ctx = { drawImage: (src: Drawn['src'], x: number, y: number, w: number, h: number) => void list.push({ src, x, y, w, h }) };

        return new Proxy(ctx, {
            get: (own, key) => Reflect.get(own, key) ?? (() => ({ addColorStop: () => undefined, data: [] })),
            set: () => true,
        }) as never;
    });
});

afterEach(() => vi.restoreAllMocks());

describe('stamps kept between batches', () => {
    it.each([['world'], ['battle']] as const)('%s: after any edits the map looks as if it was built from scratch', (mode) => {
        const rnd = mulberry32(9);

        const size = { w: 1536, h: 1024 };

        let scene: TerrainScene = mode === 'world' ? emptyWorldScene(size, 'color', 3) : emptyScene('battle', size, 'color', 3, 'grass');

        let version = 1;

        const ground = {
            tint: (x: number): [number, number, number] => [x / 2000, version / 100, 0.5],
            snow: (x: number) => (x < 300 ? 1 : 0),
            desert: (x: number) => (x > 1200 ? 1 : 0),
            get version() {
                return version;
            },
        };

        const cache = createStampCache();

        const kept = sheet();

        let stamps: TerrainStamp[] = [];

        const auto = packAutoStamps(Array.from({ length: 200 }, (_, i) => ({ name: files[(i * 7) % 60], x: rnd() * 1536, y: rnd() * 1024, w: 0, h: 0, k: 0.3, f: 0 as const })));

        for (let i = 0; i < 60; i++) {
            const roll = rnd();

            if (roll < 0.6) stamps = [...stamps, ...Array.from({ length: 6 }, () => randomStamp(rnd))];
            else if (roll < 0.8) stamps = stamps.filter(() => rnd() < 0.7);
            else if (roll < 0.9) version++;
            else scene = { ...scene, atlasTone: scene.atlasTone ? undefined : 'bright' };

            const given = mode === 'world' && i > 5 ? auto : NO_AUTO_STAMPS;

            const batch = buildStampBatch(scene, stamps, images, given, ground, cache);

            kept.take(batch);

            const anew = sheet();

            const scratch = buildStampBatch(scene, stamps, images, given, ground);

            anew.take(scratch);

            // a picture that shrank back to an automatic stamp may stay large in the sheet that is kept
            const strip = (rows: unknown[][]) => rows.map((row) => row.filter((_, k) => k !== 9 && k !== 10));

            expect(strip(kept.read(batch))).toEqual(strip(anew.read(scratch)));
        }
    });
});

function layerOf(scene: TerrainScene) {
    const calls = { whole: 0, patches: 0, batches: 0 };

    const gl = new Proxy({} as Record<string, unknown>, {
        get: (_, key: string) => {
            if (key === 'texImage2D') return () => void calls.whole++;

            if (key === 'texSubImage2D') return () => void calls.patches++;

            return /^[A-Z0-9_]+$/.test(key) ? 1 : () => (key.startsWith('create') ? {} : undefined);
        },
    }) as unknown as WebGL2RenderingContext;

    const layer = createStampLayer(gl, { upload: () => void calls.batches++ } as unknown as StampProgram);

    const ground = { tint: () => undefined, snow: () => 0, desert: () => 0, expect: () => undefined, take: () => undefined, reset: () => undefined, ready: true, version: 0 } satisfies GroundSampler;

    return {
        layer,
        frame(next = scene) {
            Object.assign(calls, { whole: 0, patches: 0, batches: 0 });
            layer.flush(next, ground);

            return { ...calls };
        },
        async slices() {
            Object.assign(calls, { whole: 0, patches: 0, batches: 0 });
            await layer.flushInSlices(scene, ground);

            return { ...calls };
        },
    };
}

describe('uploads of the stamp layer', () => {
    const scene = emptyScene('battle', { w: 1536, h: 1024 }, 'color', 3, 'grass');

    const rnd = mulberry32(4);

    const trees = Array.from({ length: 300 }, () => randomStamp(rnd, ['tree']));

    const other = randomStamp(rnd, ['boulder']);

    const otherFile = stampImage('color', other)!.file;

    it('a stamp whose picture is already there sends no picture', () => {
        const { layer, frame } = layerOf(scene);

        layer.set(trees, images);
        expect(frame()).toEqual({ whole: 1, patches: 0, batches: 1 });

        layer.set([...trees, { ...trees[0], x: 5 }], images);
        expect(frame()).toEqual({ whole: 0, patches: 0, batches: 1 });

        layer.set(trees.slice(0, 40), images);
        expect(frame()).toEqual({ whole: 0, patches: 0, batches: 1 });
    });

    it('a new picture is sent alone once the sheet has room', () => {
        const { layer, frame } = layerOf(scene);

        const tall = new Map(images).set(otherFile, { file: otherFile, width: 600, height: 900 } as unknown as TexImageSource);

        layer.set(trees, tall);
        frame();
        layer.set([...trees, other], tall);
        expect(frame()).toEqual({ whole: 1, patches: 0, batches: 1 });

        const next = randomStamp(rnd, ['crate']);

        expect(stampImage('color', next)).not.toBeNull();
        layer.set([...trees, other, next], tall);
        expect(frame()).toEqual({ whole: 0, patches: 1, batches: 1 });
    });

    it('a label or a road leaves the stamps alone, another style builds them again', () => {
        const { layer, frame } = layerOf(scene);

        layer.set(trees, images);
        frame();
        layer.set(trees, images);
        expect(frame({ ...scene, labels: [{ text: 'a', x: 1, y: 1, size: 9 }] })).toEqual({ whole: 0, patches: 0, batches: 0 });
        layer.set(trees, images);
        expect(frame({ ...scene, style: 'ink' }).batches).toBe(1);
    });

    it('takes a picture that has arrived since', () => {
        const { layer, frame } = layerOf(scene);

        const some = new Map([...images].filter(([file]) => file.includes('/tree/')));

        layer.set([...trees, other], some);
        frame();
        some.set(otherFile, images.get(otherFile)!);
        layer.set([...trees, other], some);

        const { whole, patches } = frame();

        expect(whole + patches).toBe(1);
    });

    it('a sheet uploaded in parts holds the same pictures in the same places', () => {
        const files = Object.values(STAMP_CATALOG.color).flatMap((def) => def.variants).slice(0, 120);

        const change = createStampAtlas().fit(new Map(files.map((file, i) => [file, { file, width: 60 + (i % 9) * 40, height: 50 + (i % 5) * 70 } as unknown as TexImageSource])), new Set(files), new Set());

        if (!change.whole) throw new Error('no sheet');

        const seen: Drawn[] = [];

        let bottom = 0;

        for (const { canvas, y0, y1 } of drawSheetInParts(change.whole)) {
            const added = (drawn.get(canvas) ?? []).slice(seen.length);

            expect([canvas.width, canvas.height]).toEqual([change.whole.w, change.whole.h]);
            expect(y0).toBeGreaterThanOrEqual(bottom);
            expect(added.every((d) => d.y >= y0 && d.y + d.h <= y1)).toBe(true);

            seen.push(...added);
            bottom = y1;
        }

        expect(seen).toEqual(drawn.get(drawSheet(change.whole)));
        expect(seen.length).toBeGreaterThan(60);
    });

    it('in slices the sheet is filled part by part, the stamps follow once, and a second time there is nothing to do', async () => {
        const { layer, slices, frame } = layerOf(scene);

        const all = Array.from({ length: 400 }, () => randomStamp(rnd));

        layer.set(all, images);

        const { whole, patches, batches } = await slices();

        expect([whole, batches]).toEqual([1, 1]);
        expect(patches).toBeGreaterThan(2);
        expect(await slices()).toEqual({ whole: 0, patches: 0, batches: 0 });
        expect(frame()).toEqual({ whole: 0, patches: 0, batches: 0 });
    });

    it('a bake packs its pictures from scratch', () => {
        const { layer, frame } = layerOf(scene);

        layer.set(trees, images);
        frame();
        layer.renew();
        expect(frame()).toEqual({ whole: 1, patches: 0, batches: 1 });
    });
});

describe('drawn trees and mountains of a schematic world', () => {
    const world: TerrainScene = { ...emptyWorldScene({ w: 1536, h: 1024 }, 'color', 3), stampLook: 'schematic' };

    const auto = packAutoStamps([autoStampName('tree', 0), autoStampName('mount', 1)].map((name, i) => ({ name, x: 100 * i, y: 100, w: 20, h: 20 })));

    const noImages = new Map<string, TexImageSource>();

    function shown() {
        const { layer, frame } = layerOf(world);

        layer.set([], noImages, auto);
        expect(frame()).toEqual({ whole: 1, patches: 0, batches: 1 });

        return { layer, frame };
    }

    it.each([
        ['palette', { ...world, style: 'ink' as const }],
        ['seed', { ...world, seed: 4 }],
    ])('another %s sends the pictures anew, though their names are the same', (_, next) => {
        const { layer, frame } = shown();

        layer.dropAuto();
        layer.setAuto(auto);

        expect(frame(next).whole).toBe(1);
    });

    it('a painted world draws no sprites, and another seed packs its pictures anew, as if it were the first', () => {
        const painted: TerrainScene = { ...world, stampLook: 'painted' };

        const { layer, frame } = layerOf(painted);

        const carpet = packAutoStamps(files.slice(0, 4).map((name, i) => ({ name, x: 100 * i, y: 100, w: 0, h: 0, k: 0.3, f: 0 as const })));

        layer.set([], images, carpet);
        expect(frame().whole).toBe(1);

        const canvases = vi.spyOn(document, 'createElement');

        layer.dropAuto();
        layer.setAuto(carpet);

        expect(frame({ ...painted, seed: 4 })).toEqual({ whole: 1, patches: 0, batches: 1 });
        // the sheet itself, no sprite
        expect(canvases).toHaveBeenCalledTimes(1);
    });

    it('the stamps on screen stay until the new ones are scattered', () => {
        const { layer, frame } = shown();

        const next = { ...world, seed: 4 };

        layer.dropAuto();
        layer.set([], noImages);

        expect(frame(next).batches).toBe(1);

        layer.dropAuto();

        expect(frame({ ...world, seed: 5 }).batches).toBe(0);
    });
});
