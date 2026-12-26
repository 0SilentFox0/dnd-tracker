import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

import { ROOFS, SETTLEMENT_TEXTURES } from '@/lib/constants/terrain/settlement';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { cellImage } from '@/lib/utils/canvas/terrain/settlement/__tests__/cell-canvas';
import { SPRITE_CATEGORY_PREFIX } from '@/lib/utils/canvas/terrain/settlement/painted/sprites';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';
import { makeBundle, type PlaceOptions, roadBundle, wallBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { commitBundle } from '@/lib/utils/terrain/settlement/edit/commit';
import { PALETTE, type PaletteId, ROAD_IDS, SHAPE_IDS } from '@/lib/utils/terrain/settlement/edit/palette';
import type { Pt, SBoat, SDecor, Settlement, STree } from '@/types/maps/terrain';

export const SPRITE_FILES = Object.entries(STAMP_CATALOG.color)
    .filter(([cat]) => cat.startsWith(SPRITE_CATEGORY_PREFIX))
    .flatMap(([cat, { variants }]) => variants.map((file) => ({ cat, file })));

const OPTIONS: PlaceOptions = { rot: 0.6, size: 1.6, yards: true, roof: 'auto', shape: 'auto', road: 'dirt', dens: 0.55, rad: 70 };

const TREES: STree['sp'][] = ['oak', 'birch', 'poplar', 'pine', 'willow', 'bush', 'fruit'];

const DECOR: SDecor['t'][] = ['well', 'hay', 'wheel', 'windmill', 'grave', 'sign', 'barrel', 'forge'];

/** A generated city with everything the editor can put on a map besides. */
export function fullSettlement(kind: 'city' | 'village' = 'city'): Settlement {
    const size = { w: 1000, h: 714 };

    let s: Settlement = { ...generateSettlement({ seedKey: 'golden', kind, ...size, wall: true, river: true, coast: true }).settlement, name: 'Golden', subtitle: 'City' };

    let n = 0;

    const spot = (): Pt => [60 + (n * 97) % 880, 50 + (n++ * 61) % 620];

    const put = (id: PaletteId, patch: Partial<PlaceOptions> = {}) => {
        const bundle = makeBundle(s, id, ...spot(), { ...OPTIONS, ...patch }, { seed: n });

        if (bundle) s = commitBundle(s, bundle);
    };

    for (const { items } of PALETTE) for (const id of items) put(id);

    for (const shape of SHAPE_IDS) put('hL', { shape });

    for (const road of ROAD_IDS) s = commitBundle(s, roadBundle(s, [spot(), spot(), spot()], road));

    s = commitBundle(s, wallBundle(s, [300, 80], [420, 160]));

    const id = s.nextId;

    const boats: SBoat[] = [{ sail: true }, { ship: true as const }, {}].map((o, i) => ({ id: id + i, x: spot()[0], y: 300 + i * 40, a: i * 1.4, len: 18 + i * 8, ...o }));

    const trees = TREES.map((sp, i): STree => ({ id: id + 10 + i, x: spot()[0], y: 90 + i * 70, r: 12, sp, j: 0.4 }));

    const decor = DECOR.map((t, i): SDecor => ({ id: id + 20 + i, x: spot()[0], y: 60 + i * 75, t, s: 1.4, a: i }));

    const [x, y] = spot();

    return {
        ...s,
        boats: [...s.boats, ...boats],
        trees: [...s.trees, ...trees],
        decor: [...s.decor, ...decor],
        docks: [...s.docks, { id: id + 30, a: [x, y], b: [x + 40, y + 30], w: 7 }],
        ugates: [...s.ugates, { id: id + 31, x: x + 90, y: y + 20, a: 0.4 }],
        nextId: id + 40,
    };
}

export async function settlementImages(): Promise<Map<string, TexImageSource>> {
    const plain = [SETTLEMENT_TEXTURES.savanna, SETTLEMENT_TEXTURES.jungle, SETTLEMENT_TEXTURES.sea, ...ROOFS.map((k) => `roof-${k}`)];

    const sprites = await Promise.all(
        SPRITE_FILES.map(async ({ file }): Promise<[string, TexImageSource]> => {
            const { width, height } = await sharp(fs.readFileSync(path.join(process.cwd(), 'public', file))).metadata();

            return [file, { ...(cellImage(file) as object), width, height } as unknown as TexImageSource];
        })
    );

    return new Map([...plain.map((name): [string, TexImageSource] => [name, cellImage(name)]), ...sprites]);
}
