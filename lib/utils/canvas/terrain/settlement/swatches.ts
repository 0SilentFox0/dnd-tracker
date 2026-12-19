import { paintBase } from '@/lib/utils/canvas/terrain/settlement/paint-base';
import { paintTop } from '@/lib/utils/canvas/terrain/settlement/paint-top';
import { paintTopPainted } from '@/lib/utils/canvas/terrain/settlement/painted/paint-top';
import { type PaintCtx, STY, styleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import type { SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';
import { dockFree, makeBundle, type PlaceOptions, roadBundle, wallBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { commitBundle } from '@/lib/utils/terrain/settlement/edit/commit';
import { PALETTE, type PaletteId } from '@/lib/utils/terrain/settlement/edit/palette';
import { mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import { emptySettlement } from '@/lib/utils/terrain/settlement/scene';
import type { Pt, Settlement, StampLook, TerrainStyle } from '@/types/terrain';

export const SWATCH_PX = 96;

const SU = 100;

const WATER = { c: '#6fa3b4', p: '#c9d6c6' } as const;

const DEFAULT_OPTIONS: PlaceOptions = { rot: 0, size: 1, yards: true, roof: 'auto', shape: 'auto', road: 'dirt', dens: 0.55, rad: 70 };

const TREE_SPOTS: Pt[] = [[24, 40], [44, 68], [66, 34], [80, 66], [52, 46]];

const WATER_ITEMS: readonly PaletteId[] = ['dock', 'watermill'];

export const SETTLEMENT_SWATCH_IDS: readonly PaletteId[] = PALETTE.flatMap((g) => g.items);

type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;

const defaultCanvas: MakeCanvas = (w, h) => {
    const c = document.createElement('canvas');

    c.width = w;
    c.height = h;

    return c;
};

function sceneFor(id: PaletteId): Settlement {
    const base = emptySettlement({ w: SU, h: SU }, `swatch-${id}`);

    return WATER_ITEMS.includes(id) ? { ...base, river: { pts: [[-10, 92], [SU + 10, 92]], w: 26 } } : base;
}

function bundleFor(s: Settlement, id: PaletteId) {
    if (id === 'wall') return wallBundle(s, [10, 50], [90, 50]);

    if (id === 'road') return roadBundle(s, [[6, 70], [34, 44], [66, 66], [94, 38]], 'street');

    if (id === 'dock') return makeBundle(s, id, 50, 70, DEFAULT_OPTIONS, { seed: 1 }) ?? dockFree(s, [50, 66], [50, 92], mulberry32(1));

    const spot = WATER_ITEMS.includes(id) ? [50, 68] : [50, 50];

    return makeBundle(s, id, spot[0], spot[1], DEFAULT_OPTIONS, { seed: 1 });
}

/** 96 px preview of one palette item drawn by the same painter as the map; a data URL. */
export function renderSettlementSwatch(id: PaletteId, style: TerrainStyle, tex: SettlementTextures, createCanvas: MakeCanvas = defaultCanvas, look: StampLook = 'schematic'): string {
    let s = sceneFor(id);

    if (id === 'tree') {
        for (const [x, y] of TREE_SPOTS) {
            const b = makeBundle(s, id, x, y, DEFAULT_OPTIONS, { seed: Math.round(x * y) });

            if (b) s = commitBundle(s, b);
        }
    } else {
        const b = bundleFor(s, id);

        if (b) s = commitBundle(s, b);
    }

    const st = styleKey(style);

    const scale = SWATCH_PX / SU;

    const base = createCanvas(SWATCH_PX, SWATCH_PX);

    const top = createCanvas(SWATCH_PX, SWATCH_PX);

    const out = createCanvas(SWATCH_PX, SWATCH_PX);

    const ctx = (c: CanvasRenderingContext2D): PaintCtx => ({ c, st, S: STY[st], tex, createCanvas, bare: true });

    const bc = base.getContext('2d')!;

    bc.setTransform(scale, 0, 0, scale, 0, 0);

    const painted = look === 'painted' && st === 'c';

    paintBase(ctx(bc), s, { look: painted ? 'painted' : 'schematic' });
    (painted ? paintTopPainted : paintTop)(ctx(top.getContext('2d')!), s, base, scale);

    const oc = out.getContext('2d')!;

    oc.fillStyle = WATER[st];
    oc.fillRect(0, 0, SWATCH_PX, SWATCH_PX);
    oc.drawImage(top, 0, 0);

    return out.toDataURL('image/png');
}

const cache = new Map<string, Map<PaletteId, string>>();

const cacheKey = (style: TerrainStyle, look: StampLook) => `${style}:${look}`;

export function cachedSettlementSwatches(style: TerrainStyle, look: StampLook = 'schematic'): Map<PaletteId, string> {
    return cache.get(cacheKey(style, look)) ?? new Map();
}

/** Renders every item once per style and look; later calls reuse the cache. */
export function renderSettlementSwatches(style: TerrainStyle, tex: SettlementTextures, createCanvas?: MakeCanvas, look: StampLook = 'schematic'): Map<PaletteId, string> {
    const hit = cache.get(cacheKey(style, look));

    if (hit) return hit;

    const map = new Map<PaletteId, string>();

    for (const id of SETTLEMENT_SWATCH_IDS) {
        try {
            map.set(id, renderSettlementSwatch(id, style, tex, createCanvas, look));
        } catch {
            // a failed tile keeps the flat colour
        }
    }

    cache.set(cacheKey(style, look), map);

    return map;
}

export function resetSettlementSwatchCache(): void {
    cache.clear();
}
