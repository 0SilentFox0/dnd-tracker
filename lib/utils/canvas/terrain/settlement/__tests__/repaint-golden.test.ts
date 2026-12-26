import { beforeAll, describe, expect, it } from 'vitest';

import { CELL, type CellCanvas, cellCanvas } from '@/lib/utils/canvas/terrain/settlement/__tests__/cell-canvas';
import { fullSettlement, settlementImages } from '@/lib/utils/canvas/terrain/settlement/__tests__/full-settlement';
import { createSettlementGround, type SettlementGround } from '@/lib/utils/canvas/terrain/settlement/ground-masks';
import { createSettlementPass } from '@/lib/utils/canvas/terrain/settlement/render/pass';
import { type DirtyRect, paintDab } from '@/lib/utils/terrain/mask/brush';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { makeBundle, type PlaceOptions, roadBundle, wallBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { commitBundle } from '@/lib/utils/terrain/settlement/edit/commit';
import { eraseAt } from '@/lib/utils/terrain/settlement/edit/erase';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';
import type { Settlement, TerrainScene } from '@/types/maps/terrain';

/** WebGL that only keeps what was uploaded into the textures a settlement is painted in. */
function cellGl() {
    const sheets = new Set<CellCanvas>();

    const uploads: string[] = [];

    let bound: { sheet?: CellCanvas } = {};

    const own: Record<string, unknown> = {
        createTexture: () => ({}),
        bindTexture: (_: number, texture: { sheet?: CellCanvas }) => (bound = texture),
        texImage2D: (...a: unknown[]) => {
            if (a.length !== 9 || a[8] !== null) return;

            bound.sheet = cellCanvas(a[3] as number, a[4] as number) as unknown as CellCanvas;
            sheets.add(bound.sheet);
        },
        texSubImage2D: (...[, , x, y, w, h, , , canvas]: [number, number, number, number, number, number, number, number, CellCanvas]) => {
            const sheet = bound.sheet!;

            uploads.push(`${sheet.width}:${x},${y}`);
            sheet.each([x, y, x + w, y + h], (i, cx, cy) => (sheet.cells[i] = canvas.cells[(cy - y / CELL) * canvas.cols + cx - x / CELL]));
        },
        deleteTexture: (texture: { sheet?: CellCanvas }) => {
            if (texture.sheet) sheets.delete(texture.sheet);
        },
        getShaderParameter: () => true,
        getProgramParameter: () => true,
    };

    const gl = new Proxy(own, { get: (t, key: string) => (key in t ? t[key] : /^[A-Z_0-9]+$/.test(key) ? 1 : () => ({})) });

    return { gl: gl as unknown as WebGL2RenderingContext, uploads, cells: () => [...sheets].map(({ width, height, cells }) => ({ width, height, cells: [...cells] })) };
}

let images: Map<string, TexImageSource>;

let city: Settlement;

beforeAll(async () => {
    images = await settlementImages();
    city = fullSettlement();
});

const MATERIALS = ['cobble', 'river', 'garden', 'plaza', 'harbor-water'];

const LOOKS = [
    { style: 'color', stampLook: 'painted' },
    { style: 'color', stampLook: 'schematic' },
    { style: 'ink', stampLook: 'schematic' },
] as const;

const sceneOf = (look: (typeof LOOKS)[number], settlement: Settlement): TerrainScene => ({
    ...emptyLocationScene({ w: 2000, h: 1428 }, 7),
    ...look,
    materials: MATERIALS,
    settlement,
});

function paintedMasks(): MaskSet {
    const set = createMaskSet(512, 366, 2);

    MATERIALS.forEach((_, i) => paintDab(set, i, { x: 90 + i * 80, y: 120 + i * 30, radius: 34, softness: 0.6, strength: 1 }, 'paint'));

    return set;
}

const FIT = { x: 0, y: 0, zoom: 0.4 };

// two screen px per scene px: above the picture of the whole map
const CLOSE = { x: 610, y: 420, zoom: 1.6 };

function open(scene: TerrainScene, masks: MaskSet, view: typeof FIT) {
    const { gl, uploads, cells } = cellGl();

    const pass = createSettlementPass(gl, {} as WebGLVertexArrayObject, { run: () => null }, cellCanvas)!;

    const ground: SettlementGround = createSettlementGround(cellCanvas);

    pass.setLabels({ north: 'N' });
    pass.setGround(ground);
    pass.setScene(scene, images);
    ground.setSource({ scene, set: masks, tex: images as Map<string, CanvasImageSource>, style: scene.style });
    pass.touchGround(null);

    const picture = async () => {
        pass.setPaintedWater(ground.water());
        pass.draw({ w: 900, h: 640, view, time: 0 });

        if (view === CLOSE && uploads.length < 13) await new Promise((resolve) => setTimeout(resolve, 200));

        await pass.painted();

        return cells();
    };

    return {
        picture,
        uploads,
        close: pass.dispose,
        setScene: (next: TerrainScene) => pass.setScene(next, new Map()),
        setLabels: pass.setLabels,
        touch(rect: DirtyRect, mask: number) {
            const box = ground.touch(rect, [mask]);

            if (box) pass.touchGround(box);
        },
    };
}

/** The picture of a map opened in this very state. */
async function fresh(...args: Parameters<typeof open>) {
    const map = open(...args);

    const picture = await map.picture();

    map.close();

    return { picture, tiles: map.uploads.length };
}

const OPTIONS: PlaceOptions = { rot: 0.4, size: 1, yards: true, roof: 'auto', shape: 'auto', road: 'dirt', dens: 0.55, rad: 40 };

const placed = (s: Settlement, id: Parameters<typeof makeBundle>[1], x: number, y: number) => commitBundle(s, makeBundle(s, id, x, y, OPTIONS, { seed: 3 })!);

/** Tiles are 256 su: x = 512 and y = 256 are borders between them. */
const EDITS: [string, (s: Settlement) => Settlement][] = [
    ['a house over a corner of four tiles', (s) => placed(s, 'hs', 512, 256)],
    ['a tree over a border', (s) => placed(s, 'tree', 640, 259)],
    ['a farm with its yard', (s) => placed(s, 'farm', 250, 480)],
    ['a windmill', (s) => placed(s, 'windmill', 770, 520)],
    ['a castle', (s) => placed(s, 'castle', 200, 250)],
    ['a wall', (s) => commitBundle(s, wallBundle(s, [440, 200], [600, 330]))],
    ['a road', (s) => commitBundle(s, roadBundle(s, [[300, 200], [520, 260], [560, 500]], 'dirt'))],
    ['a street and a path', (s) => commitBundle(commitBundle(s, roadBundle(s, [[100, 100], [330, 120]], 'street')), roadBundle(s, [[700, 100], [760, 300]], 'path'))],
    ['the eraser', (s) => eraseAt(s, { x: 512, y: 380 }, 60, { trees: true, roads: true, fields: true }).next],
    ['a field gone', (s) => ({ ...s, fields: s.fields.slice(1) })],
    ['the town hall gone', (s) => ({ ...s, houses: s.houses.filter((h) => h.id !== s.hallId) })],
    ['the plaza gone', (s) => ({ ...s, plazas: s.plazas.slice(1) })],
    ['another name', (s) => ({ ...s, name: 'A much longer name of the same city' })],
    ['another order of the houses', (s) => ({ ...s, houses: s.houses.toReversed() })],
    ['no river', (s) => ({ ...s, river: null })],
];

describe.each(LOOKS)('an edit paints the picture that a map opened after it has: $style, $stampLook', (look) => {
    it('one after another, with undo and redo', { timeout: 60_000 }, async () => {
        const masks = paintedMasks();

        const map = open(sceneOf(look, city), masks, FIT);

        const all = (await fresh(sceneOf(look, city), masks, FIT)).picture;

        expect(await map.picture()).toEqual(all);

        const history = [city];

        for (const [name, edit] of EDITS) {
            const next = edit(history[history.length - 1]);

            history.push(next);
            map.setScene(sceneOf(look, next));

            const picture = await map.picture();

            // the other looks are compared after the last edit only: a whole map takes the test 0.3 s
            if (look === LOOKS[0]) expect(picture, name).toEqual((await fresh(sceneOf(look, next), masks, FIT)).picture);
        }

        for (const s of history.toReversed()) {
            map.setScene(sceneOf(look, s));
            await map.picture();
        }

        expect(await map.picture(), 'undo').toEqual(all);

        for (const s of history) map.setScene(sceneOf(look, s));

        expect(await map.picture(), 'redo').toEqual((await fresh(sceneOf(look, history[history.length - 1]), masks, FIT)).picture);
        map.close();
    });

    it.each([['the whole map', FIT], ['a close view', CLOSE]] as const)('strokes of materials and water, %s', { timeout: 60_000 }, async (_, view) => {
        const masks = paintedMasks();

        const scene = sceneOf(look, city);

        const map = open(scene, masks, view);

        await map.picture();

        const before = masks.data.map((m) => m.slice());

        const rects: DirtyRect[] = [];

        for (let i = 0; i < MATERIALS.length; i++) {
            const rect = paintDab(masks, i, { x: 230 + i * 12, y: 160 + i * 8, radius: 14, softness: 0.4, strength: 1 }, i === 3 ? 'erase' : 'paint');

            if (!rect) continue;

            rects.push(rect);
            map.touch(rect, 0);
            map.touch(rect, 1);

            expect(await map.picture(), MATERIALS[i]).toEqual((await fresh(scene, masks, view)).picture);
        }

        masks.data.forEach((m, i) => m.set(before[i]));

        for (const rect of rects) for (const mask of [0, 1]) map.touch(rect, mask);

        expect(await map.picture(), 'undo').toEqual((await fresh(scene, masks, view)).picture);
        map.close();
    });
});

describe('an edit paints only the tiles it touches', () => {
    const look = LOOKS[0];

    it.each([
        ['a house inside a tile', (s: Settlement) => placed(s, 'hs', 380, 380), 1],
        ['a house over a corner', (s: Settlement) => placed(s, 'hs', 512, 256), 4],
        ['a tree', (s: Settlement) => placed(s, 'tree', 120, 130), 1],
        ['nothing', (s: Settlement) => ({ ...s, nextId: s.nextId + 1 }), 0],
        ['no river', (s: Settlement) => ({ ...s, river: null }), 12],
    ])('%s', async (_, edit, tiles) => {
        const map = open(sceneOf(look, city), paintedMasks(), FIT);

        await map.picture();
        expect(map.uploads).toHaveLength(12);
        map.setScene(sceneOf(look, edit(city)));
        await map.picture();
        expect(map.uploads.slice(12)).toHaveLength(tiles);
        map.close();
    });
});
