import { createCanvas as defaultCanvas } from '@/lib/utils/canvas/create-canvas';
import { paintBase } from '@/lib/utils/canvas/terrain/settlement/paint-base';
import { paintTop } from '@/lib/utils/canvas/terrain/settlement/paint-top';
import { paintTopPainted } from '@/lib/utils/canvas/terrain/settlement/painted/paint-top';
import { type PaintCtx, STY, styleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import type { SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';
import { whenIdle } from '@/lib/utils/common/async/idle';
import { dockFree, makeBundle, type PlaceOptions, roadBundle, wallBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { commitBundle } from '@/lib/utils/terrain/settlement/edit/commit';
import { PALETTE, type PaletteId, ROAD_IDS, ROOF_IDS, SHAPE_IDS } from '@/lib/utils/terrain/settlement/edit/palette';
import { mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import { emptySettlement } from '@/lib/utils/terrain/settlement/scene';
import type { Pt, Settlement, StampLook, TerrainStyle } from '@/types/maps/terrain';

export interface ThumbSize {
    px: { w: number; h: number };
    type: 'image/png' | 'image/webp';
}

export const SWATCH: ThumbSize = { px: { w: 96, h: 96 }, type: 'image/png' };

const SU = 100;

const WATER = { c: '#6fa3b4', p: '#c9d6c6' } as const;

const DEFAULT_OPTIONS: PlaceOptions = { rot: 0, size: 1, yards: true, roof: 'auto', shape: 'auto', road: 'dirt', dens: 0.55, rad: 70 };

const TREE_SPOTS: Pt[] = [[24, 40], [44, 68], [66, 34], [80, 66], [52, 46]];

const WATER_ITEMS: readonly PaletteId[] = ['dock', 'watermill'];

export type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;

function sceneFor(id: PaletteId): Settlement {
    const base = emptySettlement({ w: SU, h: SU }, `swatch-${id}`);

    if (id === 'gate') return { ...base, uwalls: [{ id: 0, run: [[4, 50], [96, 50]] }] };

    return WATER_ITEMS.includes(id) ? { ...base, river: { pts: [[-10, 92], [SU + 10, 92]], w: 26 } } : base;
}

function bundleFor(s: Settlement, id: PaletteId, opt: PlaceOptions, road: PlaceOptions['road']) {
    if (id === 'wall') return wallBundle(s, [10, 50], [90, 50]);

    if (id === 'road') return roadBundle(s, [[6, 70], [34, 44], [66, 66], [94, 38]], road);

    if (id === 'dock') return makeBundle(s, id, 50, 70, opt, { seed: 1 }) ?? dockFree(s, [50, 66], [50, 92], mulberry32(1));

    const spot = WATER_ITEMS.includes(id) ? [50, 68] : [50, 50];

    return makeBundle(s, id, spot[0], spot[1], opt, { seed: 1 });
}

export type SettlementSwatchId = PaletteId | `roof:${string}` | `shape:${string}` | `road:${string}`;

export const SETTLEMENT_SWATCH_IDS: readonly SettlementSwatchId[] = [
    ...PALETTE.flatMap((g) => g.items),
    ...ROOF_IDS.map((r): SettlementSwatchId => `roof:${r}`),
    ...SHAPE_IDS.map((r): SettlementSwatchId => `shape:${r}`),
    ...ROAD_IDS.map((r): SettlementSwatchId => `road:${r}`),
];

export interface PaintTarget {
    style: TerrainStyle;
    tex: SettlementTextures;
    look: StampLook;
    createCanvas?: MakeCanvas;
    /** Output size in px; the settlement is scaled to fit its width. */
    px: { w: number; h: number };
}

/** What a thumbnail asks of its canvas, on the page or in a worker. */
export type ThumbCtx = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect' | 'drawImage'>;

/** Paints `s` with the map painter (base + top) over flat water. */
export function paintThumb(oc: ThumbCtx, s: Settlement, { style, tex, look, createCanvas = defaultCanvas, px }: PaintTarget): void {
    const st = styleKey(style);

    const scale = px.w / s.w;

    const base = createCanvas(px.w, px.h);

    const top = createCanvas(px.w, px.h);

    const ctx = (c: CanvasRenderingContext2D): PaintCtx => ({ c, st, S: STY[st], tex, createCanvas, bare: true });

    const bc = base.getContext('2d')!;

    bc.setTransform(scale, 0, 0, scale, 0, 0);

    const painted = look === 'painted' && st === 'c';

    paintBase(ctx(bc), s, { look: painted ? 'painted' : 'schematic' });
    (painted ? paintTopPainted : paintTop)(ctx(top.getContext('2d')!), s, base, scale);

    oc.fillStyle = WATER[st];
    oc.fillRect(0, 0, px.w, px.h);
    oc.drawImage(top, 0, 0);
}

/** The same on a canvas of its own, as a data URL. */
export function paintSettlementUrl(s: Settlement, target: PaintTarget, type?: ThumbSize['type']): string {
    const out = (target.createCanvas ?? defaultCanvas)(target.px.w, target.px.h);

    paintThumb(out.getContext('2d')!, s, target);

    return out.toDataURL(type);
}

function optionsFor(id: SettlementSwatchId): { brush: PaletteId; opt: PlaceOptions; road: PlaceOptions['road'] } {
    const [kind, value] = id.split(':');

    if (kind === 'roof') return { brush: 'hs', opt: { ...DEFAULT_OPTIONS, roof: value as PlaceOptions['roof'] }, road: 'street' };

    if (kind === 'shape') return { brush: 'hs', opt: { ...DEFAULT_OPTIONS, shape: value as PlaceOptions['shape'] }, road: 'street' };

    if (kind === 'road') return { brush: 'road', opt: DEFAULT_OPTIONS, road: value as PlaceOptions['road'] };

    return { brush: id as PaletteId, opt: DEFAULT_OPTIONS, road: 'street' };
}

/** A tiny settlement that shows one palette item or parameter value. */
export function swatchScene(id: SettlementSwatchId): Settlement {
    const { brush, opt, road } = optionsFor(id);

    let s = sceneFor(brush);

    if (brush === 'tree') {
        for (const [x, y] of TREE_SPOTS) {
            const b = makeBundle(s, brush, x, y, opt, { seed: Math.round(x * y) });

            if (b) s = commitBundle(s, b);
        }
    } else {
        const b = bundleFor(s, brush, opt, road);

        if (b) s = commitBundle(s, b);
    }

    return s;
}

/** Preview of one palette item or parameter value drawn by the same painter as the map; a data URL. */
export function renderSettlementSwatch(id: SettlementSwatchId, style: TerrainStyle, tex: SettlementTextures, createCanvas?: MakeCanvas, look: StampLook = 'schematic'): string {
    return paintSettlementUrl(swatchScene(id), { style, tex, look, createCanvas, px: SWATCH.px }, SWATCH.type);
}

const cache = new Map<string, Map<SettlementSwatchId, string>>();

const cacheKey = (style: TerrainStyle, look: StampLook) => `${style}:${look}`;

export function cachedSettlementSwatches(style: TerrainStyle, look: StampLook = 'schematic'): Map<SettlementSwatchId, string> {
    return cache.get(cacheKey(style, look)) ?? new Map();
}

export function keepSettlementSwatches(style: TerrainStyle, look: StampLook, map: Map<SettlementSwatchId, string>): Map<SettlementSwatchId, string> {
    cache.set(cacheKey(style, look), map);

    return map;
}

/** Renders every item once per style and look; later calls reuse the cache. */
export function renderSettlementSwatches(style: TerrainStyle, tex: SettlementTextures, createCanvas?: MakeCanvas, look: StampLook = 'schematic'): Map<SettlementSwatchId, string> {
    const hit = cache.get(cacheKey(style, look));

    if (hit) return hit;

    const map = new Map<SettlementSwatchId, string>();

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

const CHUNK = 4;

/** Like `renderSettlementSwatches`, but yields to the browser between chunks of items; returns a canceller. */
export function renderSettlementSwatchesChunked(
    style: TerrainStyle,
    tex: SettlementTextures,
    look: StampLook,
    onDone: (map: Map<SettlementSwatchId, string>) => void,
    schedule: (run: () => void) => () => void = whenIdle,
    createCanvas?: MakeCanvas
): () => void {
    const hit = cache.get(cacheKey(style, look));

    if (hit) {
        onDone(hit);

        return () => {};
    }

    const map = new Map<SettlementSwatchId, string>();

    let cancel = () => {};

    const step = (from: number) => {
        for (const id of SETTLEMENT_SWATCH_IDS.slice(from, from + CHUNK)) {
            try {
                map.set(id, renderSettlementSwatch(id, style, tex, createCanvas, look));
            } catch {
                // a failed tile keeps the flat colour
            }
        }

        if (from + CHUNK < SETTLEMENT_SWATCH_IDS.length) {
            cancel = schedule(() => step(from + CHUNK));

            return;
        }

        cache.set(cacheKey(style, look), map);
        onDone(map);
    };

    cancel = schedule(() => step(0));

    return () => cancel();
}

export function resetSettlementSwatchCache(): void {
    cache.clear();
}
