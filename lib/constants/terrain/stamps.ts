import { BLOCKED_MATERIALS } from '@/lib/constants/map-art/materials';
import { stampDef } from '@/lib/constants/map-art/stamps';
import { STAMP_DATA } from '@/lib/constants/terrain/stamps-data';
import type { StampCatalogData } from '@/lib/constants/terrain/types';
import type { StampType, TerrainStamp, TerrainStyle } from '@/types/maps/terrain';

export const STAMP_CATALOG: StampCatalogData = STAMP_DATA;

export const STAMP_REF_SIZE = 2048;

/** Stamp type ids saved before the catalog existed. */
const LEGACY_TYPES: Record<string, string> = { forest: 'tree' };

export function stampVariants(style: TerrainStyle, type: StampType): string[] {
    return STAMP_CATALOG[style][type]?.variants ?? STAMP_CATALOG[style][LEGACY_TYPES[type]]?.variants ?? [];
}

export const LEGACY_STAMP_PREFIX = 'legacy:';

export interface StampImage {
    file: string;
    /**
     * Legacy sprites are sized in grid cells (cols × rows × scene px per cell) and centred on their point, native ones
     * are sized by the image and stand on it.
     */
    cells?: { cols: number; rows: number };
    /** The picture keeps its proportions inside the cells. */
    contain?: true;
}

/** `legacy:<id>` resolves to a map-art stamp (by id) or a blocked-cell sprite (by material id). */
export function stampImage(style: TerrainStyle, stamp: Pick<TerrainStamp, 't' | 'v'>): StampImage | null {
    if (stamp.t.startsWith(LEGACY_STAMP_PREFIX)) {
        const id = stamp.t.slice(LEGACY_STAMP_PREFIX.length);

        const def = stampDef(id);

        if (def) return { file: def.file, cells: { cols: def.cols, rows: def.rows }, ...(def.contain && { contain: true as const }) };

        const sprite = BLOCKED_MATERIALS.find((m) => m.id === id)?.sprite;

        return sprite ? { file: sprite, cells: { cols: 1, rows: 1 } } : null;
    }

    const files = stampVariants(style, stamp.t);

    const file = files[stamp.v] ?? (files.length > 0 ? files[stamp.v % files.length] : undefined);

    return file ? { file } : null;
}

export { STAMP_BLOCKING } from '@/lib/constants/terrain/stamp-blocking';
