// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

import { packAutoStamps } from '../auto-columns';
import { STAMP_STRIDE } from '../instance-row';

import { ATLAS_CARPET, atlasTable, STAMP_LAND_TINT } from '@/lib/constants/terrain/atlas';
import { STAMP_CATALOG, stampVariants } from '@/lib/constants/terrain/stamps';
import { buildStampBatch, isSeaStamp } from '@/lib/utils/canvas/terrain/stamps/batch';
import { autoStampEntries } from '@/lib/utils/canvas/terrain/world/scatter/auto-entries';
import { emptyScene } from '@/lib/utils/terrain/scene';
import { isMountSymbol, SETTLEMENT_GRADE } from '@/lib/utils/terrain/world/stamps/painted-pick';

const scene = emptyScene('world', { w: 1536, h: 1536 }, 'color', 1, 'ocean');

const img = { width: 10, height: 10 } as unknown as TexImageSource;

describe('buildStampBatch with auto stamps', () => {
    it('sorts auto entries by y and skips those without an image', () => {
        const batch = buildStampBatch(scene, [], new Map([['auto:tree:0', img]]), packAutoStamps([
            { name: 'auto:tree:0', x: 5, y: 50, w: 4, h: 4 },
            { name: 'auto:tree:0', x: 6, y: 20, w: 4, h: 4 },
            { name: 'auto:pine:1', x: 7, y: 10, w: 4, h: 4 },
        ]));

        expect(batch.count).toBe(2);
        expect(batch.data[1]).toBe(20);
        expect(batch.data[STAMP_STRIDE + 1]).toBe(50);
    });
});

describe('buildStampBatch painted auto stamps', () => {
    it('sizes catalog auto stamps from the image and the catalog scale', () => {
        const wide = { width: 100, height: 50 } as unknown as TexImageSource;

        const batch = buildStampBatch(scene, [], new Map([['/p.webp', wide]]), packAutoStamps([
            { name: '/p.webp', x: 1, y: 2, w: 0, h: 0, k: 0.5 },
        ]));

        // stampDrawSize: image * k * longEdge / 2048
        expect(batch.data[2]).toBeCloseTo(100 * 0.5 * (1536 / 2048));
        expect(batch.data[3]).toBeCloseTo(50 * 0.5 * (1536 / 2048));
    });
});

describe('autoStampEntries', () => {
    it('sizes in ref px and anchors mountains lower than the origin', () => {
        const [m, t] = autoStampEntries(
            [
                { kind: 'mount', v: 1, x: 10, y: 100, s: 1 },
                { kind: 'tree', v: 2, x: 10, y: 100, s: 1 },
            ],
            { w: 1536, h: 1536 },
            'color',
        );

        expect(m).toMatchObject({ name: 'auto:mount:1', w: 70, h: 56 });
        expect(m.y).toBeCloseTo(100 + 5.6);
        expect(t).toMatchObject({ name: 'auto:tree:2', y: 100, w: 26 });
    });
});

describe('buildStampBatch atlas', () => {
    it('shrinks the images instead of dropping the ones that do not fit', () => {
        const all = Object.entries(STAMP_CATALOG.color).flatMap(([t, def]) => def.variants.map((file, v) => ({ t, v, file })));

        const image = { width: 256, height: 256 } as unknown as TexImageSource;

        const stamps = all.map(({ t, v }, i) => ({ t, v, x: i, y: i, s: 1, r: 0 }));

        expect(buildStampBatch(scene, stamps, new Map(all.map((x) => [x.file, image]))).count).toBe(all.length);
    });
});

describe('buildStampBatch grading', () => {
    it('writes tint and grade after the uv', () => {
        const wide = { width: 100, height: 50 } as unknown as TexImageSource;

        const batch = buildStampBatch(scene, [], new Map([['/p.webp', wide]]), packAutoStamps([
            { name: '/p.webp', x: 1, y: 2, w: 0, h: 0, k: 0.5, tint: [0.1, 0.2, 0.3], grade: 0.4 },
            { name: '/p.webp', x: 1, y: 9, w: 3, h: 3 },
            { name: '/p.webp', x: 1, y: 5, w: 0, h: 0, k: 0.5, tint: [0.4, 0.5, 0.6] },
        ]));

        expect([...batch.data.slice(12, 16)].map((n) => +n.toFixed(2))).toEqual([0.1, 0.2, 0.3, 0.4]);
        expect(batch.data[STAMP_STRIDE + 15]).toBe(1);
        expect(batch.data[2 * STAMP_STRIDE + 15]).toBe(0);
    });
});

describe('carpet clearance, atlas packing and sea symbols', () => {
    const big = { width: 256, height: 256 } as unknown as TexImageSource;

    const castleFile = stampVariants('color', 'castle')[0];

    const castle = { t: 'castle', v: 0, x: 700, y: 700, s: STAMP_CATALOG.color.castle.baseScale, r: 0 };

    const radius = (STAMP_CATALOG.color.castle.footprint * 1536) / 2;

    const tree = (x: number, y: number) => ({ name: '/t.webp', x, y, w: 0, h: 0, k: 0.3, f: 0 as const });

    it('drops carpet stamps inside a symbol footprint and keeps those beyond 1.2x', () => {
        const batch = buildStampBatch(scene, [castle], new Map([[castleFile, big], ['/t.webp', big]]), packAutoStamps([
            tree(700 + radius * 0.5, 700),
            tree(700 + radius * 1.2, 700),
            { name: '/t.webp', x: 700, y: 700, w: 5, h: 5 },
        ]));

        expect(batch.count).toBe(3);
    });

    it('paints land symbols with the land tint and leaves sea symbols ungraded', () => {
        const batch = buildStampBatch(scene, [castle], new Map([[castleFile, big]]));

        expect([...batch.data.slice(12, 16)].map((n) => +n.toFixed(2))).toEqual([...STAMP_LAND_TINT, SETTLEMENT_GRADE].map((n) => +n.toFixed(2)));
        expect(['ship', 'sea-rocks', 'lighthouse', 'sea-monster'].every(isSeaStamp)).toBe(true);
        expect(isSeaStamp('castle')).toBe(false);
    });

    it('keeps a full carpet category set within a 2048 px atlas and draws minified entries at natural size', () => {
        const names = Array.from({ length: 25 }, (_, c) => Array.from({ length: 6 }, (_, v) => `/c${c}-${v}.webp`)).flat();

        const batch = buildStampBatch(scene, [], new Map(names.map((n) => [n, big])), packAutoStamps(names.map((name, i) => ({ name, x: i, y: i, w: 0, h: 0, k: 0.5, f: 0 as const }))));

        expect(batch.atlas.size.h).toBeLessThanOrEqual(2048);
        expect(batch.count).toBe(150);

        const u = batch.data[8] * 2048;

        const uEnd = batch.data[10] * 2048;

        expect(uEnd - u).toBeLessThanOrEqual(ATLAS_CARPET.miniPx);
        expect(batch.data[2]).toBeCloseTo(256 * 0.5 * (1536 / 2048));
    });

    it('packs a name used by a hand stamp at full resolution', () => {
        const batch = buildStampBatch(scene, [{ t: 'castle', v: 0, x: 1, y: 1, s: 0.3, r: 0 }], new Map([[castleFile, big]]), packAutoStamps([
            { name: castleFile, x: 9, y: 9, w: 0, h: 0, k: 0.3, f: 0 },
        ]));

        expect(Math.round((batch.data[10] - batch.data[8]) * 2048)).toBe(256);
    });
});

describe('manual symbol hue', () => {
    const big = { width: 256, height: 256 } as unknown as TexImageSource;

    const file = stampVariants('color', 'castle')[0];

    const castle = (x: number, hue?: number) => ({ t: 'castle', v: 0, x, y: 700, s: 1, r: 0, hue });

    it('reaches the instance attribute only past the placement jitter and for graded land symbols', () => {
        const batch = buildStampBatch(scene, [castle(100, 40), castle(200, 5), castle(300)], new Map([[file, big]]));

        expect([0, 1, 2].map((i) => batch.data[i * STAMP_STRIDE + 6])).toEqual([40, 0, 0]);
    });

    it('is ignored when the look is schematic', () => {
        const flat = { ...scene, stampLook: 'schematic' as const };

        expect(buildStampBatch(flat, [castle(100, 40)], new Map([[file, big]])).data[6]).toBe(0);
    });
});

describe('manual symbol ink, ground tint and mount detection', () => {
    const big = { width: 256, height: 256 } as unknown as TexImageSource;

    const colorFile = stampVariants('color', 'castle')[0];

    const inkFile = stampVariants('ink', 'castle')[0];

    const hand = (t: string, x = 100) => ({ t, v: 0, x, y: 700, s: 1, r: 0, hue: 105 });

    it('drops the manual hue in ink and keeps it in color', () => {
        const ink = emptyScene('world', { w: 1536, h: 1536 }, 'ink', 1, 'ocean');

        expect(buildStampBatch(ink, [hand('castle')], new Map([[inkFile, big]])).data[6]).toBe(0);
        expect(buildStampBatch(scene, [hand('castle')], new Map([[colorFile, big]])).data[6]).toBe(105);
    });

    it('falls back to the mount tint for wm-mountain* and the base tint otherwise', () => {
        const tints = atlasTable('inkarnate', 'stampTints');

        const wm = stampVariants('color', 'wm-mountain-range');

        const mountain = buildStampBatch(scene, [hand('wm-mountain-range')], new Map(wm.map((f) => [f, big])));

        const castle = buildStampBatch(scene, [hand('castle')], new Map([[colorFile, big]]));

        if (wm.length > 0) expect([...mountain.data.slice(12, 15)].map((n) => +n.toFixed(3))).toEqual([...tints.mount].map((n) => +n.toFixed(3)));

        expect([...castle.data.slice(12, 15)].map((n) => +n.toFixed(3))).toEqual([...tints.base].map((n) => +n.toFixed(3)));
        expect(isMountSymbol('wm-mountain-snow') && isMountSymbol('mountain') && !isMountSymbol('wm-castle')).toBe(true);
    });

    it('takes the tint of a manual symbol from the ground sampler', () => {
        const batch = buildStampBatch(scene, [hand('castle', 321)], new Map([[colorFile, big]]), undefined, { tint: (x, y) => [x / 1000, y / 1000, 0.5] });

        expect([...batch.data.slice(12, 15)].map((n) => +n.toFixed(3))).toEqual([0.321, 0.7, 0.5]);
    });
});

describe('hand-placed trees on snow', () => {
    const tree = { id: 't', t: 'pine', v: 0, x: 100, y: 100, s: 1, r: 0, f: false } as unknown as import('@/types/maps/terrain').TerrainStamp;

    const imgs = new Map([...stampVariants('color', 'pine'), ...stampVariants('color', 'wm-tree-conifer-snow')].map((f) => [f, img] as const));

    const nameAt = (snow: number) => {
        const batch = buildStampBatch(scene, [tree], imgs, undefined, { snow: () => snow });

        return batch.count;
    };

    it('swaps to a snow variant only when the ground is snowy and its image is available', () => {
        const snowOnly = new Map(stampVariants('color', 'wm-tree-conifer-snow').map((f) => [f, img] as const));

        const swapped = buildStampBatch(scene, [tree], snowOnly, undefined, { snow: () => 0.9 });

        const kept = buildStampBatch(scene, [tree], snowOnly, undefined, { snow: () => 0.1 });

        expect(swapped.count).toBe(1);
        expect(kept.count).toBe(0);
        expect(nameAt(0.1)).toBe(1);
    });

    it('leaves non-tree stamps alone', () => {
        const mount = { ...tree, t: 'mountain' };

        expect(buildStampBatch(scene, [mount], new Map(stampVariants('color', 'wm-tree-conifer-snow').map((f) => [f, img] as const)), undefined, { snow: () => 1 }).count).toBe(0);
    });
});

describe('hand-placed mountains on sand', () => {
    const mount = { id: 'm', t: 'mountain', v: 0, x: 100, y: 100, s: 1, r: 0, f: false } as unknown as import('@/types/maps/terrain').TerrainStamp;

    const bright = { ...scene, mode: 'world', atlasTone: 'bright' } as typeof scene;

    const desertOnly = new Map(stampVariants('color', 'wm-mountain-desert').map((f) => [f, img] as const));

    it('swaps to the brown desert mountain only in the bright tone on sand', () => {
        expect(buildStampBatch(bright, [mount], desertOnly, undefined, { desert: () => 0.9 }).count).toBe(1);
        expect(buildStampBatch(bright, [mount], desertOnly, undefined, { desert: () => 0.1 }).count).toBe(0);
        expect(buildStampBatch({ ...bright, atlasTone: undefined } as typeof scene, [mount], desertOnly, undefined, { desert: () => 0.9 }).count).toBe(0);
    });
});
