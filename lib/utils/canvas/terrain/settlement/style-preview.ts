import { type MakeCanvas, paintSettlementUrl } from '@/lib/utils/canvas/terrain/settlement/swatches';
import type { SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';
import { makeBundle, type PlaceOptions, roadBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { commitBundle } from '@/lib/utils/terrain/settlement/edit/commit';
import type { PaletteId } from '@/lib/utils/terrain/settlement/edit/palette';
import { emptySettlement } from '@/lib/utils/terrain/settlement/scene';
import type { Pt, Settlement, StampLook, TerrainStyle } from '@/types/terrain';

export const PREVIEW_PX = { w: 280, h: 176 } as const;

const SU = { w: 160, h: 100 } as const;

const OPTIONS: PlaceOptions = { rot: 0, size: 1, yards: true, roof: 'auto', shape: 'auto', road: 'dirt', dens: 0.55, rad: 70 };

const HOUSES: [PaletteId, number, number][] = [['hs', 44, 56], ['hl', 86, 40], ['hs', 100, 70]];

const TREES: Pt[] = [[132, 30], [142, 52], [22, 34], [128, 74]];

const ROAD: Pt[] = [[0, 84], [50, 82], [110, 90], [160, 78]];

/** The fixed mini-settlement every style card is painted from: three houses, trees and a road. */
export function settlementPreviewScene(): Settlement {
    let s = emptySettlement(SU, 'style-preview');

    const add = (id: PaletteId, x: number, y: number, seed: number) => {
        const b = makeBundle(s, id, x, y, OPTIONS, { seed });

        if (b) s = commitBundle(s, b);
    };

    s = commitBundle(s, roadBundle(s, ROAD, 'dirt'));
    HOUSES.forEach(([id, x, y], i) => add(id, x, y, i + 1));
    TREES.forEach(([x, y], i) => add('tree', x, y, 10 + i));

    return s;
}

/** Painted needs the colour style; ink has a single look. */
export const settlementPreviewKey = (style: TerrainStyle, look: StampLook) => `${style}:${style === 'ink' ? 'schematic' : look}`;

export const SETTLEMENT_PREVIEW_SPECS: readonly { style: TerrainStyle; look: StampLook }[] = [
    { style: 'color', look: 'painted' },
    { style: 'color', look: 'schematic' },
    { style: 'ink', look: 'schematic' },
];

const cache = new Map<string, string>();

export function cachedSettlementPreviews(): Map<string, string> {
    return new Map(cache);
}

const defaultCanvas: MakeCanvas = (w, h) => {
    const c = document.createElement('canvas');

    c.width = w;
    c.height = h;

    return c;
};

/** Renders the missing style cards once with the map painter; later calls reuse the cache. */
export function renderSettlementPreviews(tex: SettlementTextures, createCanvas: MakeCanvas = defaultCanvas): Map<string, string> {
    const scene = settlementPreviewScene();

    for (const { style, look } of SETTLEMENT_PREVIEW_SPECS) {
        const key = settlementPreviewKey(style, look);

        if (cache.has(key)) continue;

        try {
            cache.set(key, paintSettlementUrl(scene, { style, tex, look, createCanvas, px: PREVIEW_PX }, 'image/webp'));
        } catch {
            // a failed card keeps the flat colour
        }
    }

    return cachedSettlementPreviews();
}

export function resetSettlementPreviewCache(): void {
    cache.clear();
}
