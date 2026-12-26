import { ATLAS_CARPET } from '@/lib/constants/terrain/atlas';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { PAINTED_EXTRA_SYMBOLS, WM_CATEGORIES, WORLD_SYMBOLS } from '@/lib/constants/terrain/world-channels';
import type { TerrainStamp, TerrainStyle } from '@/types/maps/terrain';

const NATURE = new Set(['palm', 'hill', 'tree-dead']);

const CLEARING = new Set<string>([
    ...WORLD_SYMBOLS.filter((c) => !NATURE.has(c)),
    ...WM_CATEGORIES.filter((c) => c !== 'wm-compass'),
    ...PAINTED_EXTRA_SYMBOLS,
]);

export interface ClearZone {
    x: number;
    y: number;
    r: number;
}

/** The footprint of a placed symbol, where no carpet stamp (an entry with `f`) may have its centre; null for stamps that clear nothing. */
export function clearZoneOf({ t, x, y, s }: TerrainStamp, style: TerrainStyle, size: { w: number; h: number }): ClearZone | null {
    const cat = STAMP_CATALOG[style][t];

    if (!CLEARING.has(t) || !cat) return null;

    const r = ((cat.footprint * Math.max(size.w, size.h) * (s / cat.baseScale)) / 2) * ATLAS_CARPET.clearK;

    return r > 0 ? { x, y, r } : null;
}
