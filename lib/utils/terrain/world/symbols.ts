import { STAMP_CATALOG, stampVariants } from '@/lib/constants/terrain/stamps';
import {
    PAINTED_EXTRA_SYMBOLS,
    PAINTED_SYMBOL_ALIAS,
    SEA_STAMP_CATEGORIES,
    WORLD_SYMBOLS,
    worldSlot,
} from '@/lib/constants/terrain/world-channels';
import { mulberry32, randInt } from '@/lib/utils/common/rng';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { StampLook, TerrainScene, TerrainStamp, TerrainStyle } from '@/types/terrain';

export type SymbolKind = 'land' | 'sea';

const LAND_THRESHOLD = 0.5;

const LAND = worldSlot('land');

/** Raw (unblurred) land coverage under a scene point; outside the scene counts as sea. */
export function rawLandAt(set: MaskSet, sceneSize: { w: number; h: number }, p: { x: number; y: number }): number {
    const k = set.w / sceneSize.w;

    const x = Math.floor(p.x * k);

    const y = Math.floor(p.y * k);

    const mask = set.data[LAND.mask];

    if (!mask || x < 0 || y < 0 || x >= set.w || y >= set.h) return 0;

    return mask[(y * set.w + x) * 4 + LAND.channel] / 255;
}

const available = (style: TerrainStyle, ids: readonly string[]) =>
    ids.filter((id) => stampVariants(style, id).length > 0 && STAMP_CATALOG[style][id]);

const inCatalog = (style: TerrainStyle, id: string) => available(style, [id]).length > 0;

/** Painted look swaps a symbol for its atlas `wm-*` twin when the catalog has it; the schematic look never does. */
export const symbolFor = (style: TerrainStyle, id: string, look: StampLook = 'painted'): string => {
    const alias = PAINTED_SYMBOL_ALIAS[id];

    return look === 'painted' && alias && inCatalog(style, alias) ? alias : id;
};

export function landSymbols(style: TerrainStyle, look: StampLook = 'painted'): string[] {
    const base = available(
        style,
        WORLD_SYMBOLS.map((id) => symbolFor(style, id, look)),
    );

    return look === 'painted' ? [...base, ...available(style, PAINTED_EXTRA_SYMBOLS)] : base;
}

export const seaSymbols = (style: TerrainStyle) => available(style, SEA_STAMP_CATEGORIES);

/** A stamp at `p`, or null when the terrain under it (land vs sea) does not suit `kind`. */
export function placeSymbol(
    scene: TerrainScene,
    masks: MaskSet,
    type: string,
    p: { x: number; y: number },
    kind: SymbolKind,
    variant?: number | null,
): TerrainStamp | null {
    const land = rawLandAt(masks, scene.size, p) >= LAND_THRESHOLD;

    if ((kind === 'land') !== land) return null;

    const variants = stampVariants(scene.style, type);

    const cat = STAMP_CATALOG[scene.style][type];

    if (variants.length === 0 || !cat) return null;

    const rnd = mulberry32(scene.seed + scene.stamps.length * 7919 + 1);

    const random = randInt(rnd, variants.length);

    const stamp: TerrainStamp = {
        t: type,
        v: variant != null && variant >= 0 && variant < variants.length ? variant : random,
        x: p.x,
        y: p.y,
        s: cat.baseScale * (0.8 + rnd() * 0.4),
        r: 0,
        hue: Math.round((rnd() * 2 - 1) * 8),
    };

    if (rnd() < 0.5) stamp.f = true;

    return stamp;
}

/** Scene units a placed symbol takes across. */
export function symbolWidth({ style, size }: Pick<TerrainScene, 'style' | 'size'>, { t, s }: TerrainStamp): number {
    const cat = STAMP_CATALOG[style][t];

    return cat ? (cat.footprint * Math.max(size.w, size.h) * s) / cat.baseScale : 0;
}

export function removeStampsWithin(
    stamps: readonly TerrainStamp[],
    center: { x: number; y: number },
    radius: number,
): TerrainStamp[] {
    return stamps.filter((s) => Math.hypot(s.x - center.x, s.y - center.y) > radius);
}
