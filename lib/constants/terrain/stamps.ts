import { BLOCKED_MATERIALS } from '@/lib/constants/map-art/materials';
import { stampDef } from '@/lib/constants/map-art/stamps';
import { STAMP_DATA } from '@/lib/constants/terrain/stamps-data';
import type { StampCatalogData } from '@/lib/constants/terrain/types';
import type { StampType, TerrainStamp, TerrainStyle } from '@/types/terrain';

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
    /** Legacy sprites are sized in grid cells (cols × rows × scene px per cell), native ones by image size. */
    cells?: { cols: number; rows: number };
}

/** `legacy:<id>` resolves to a map-art stamp (by id) or a blocked-cell sprite (by material id). */
export function stampImage(style: TerrainStyle, stamp: Pick<TerrainStamp, 't' | 'v'>): StampImage | null {
    if (stamp.t.startsWith(LEGACY_STAMP_PREFIX)) {
        const id = stamp.t.slice(LEGACY_STAMP_PREFIX.length);

        const def = stampDef(id);

        if (def) return { file: def.file, cells: { cols: def.cols, rows: def.rows } };

        const sprite = BLOCKED_MATERIALS.find((m) => m.id === id)?.sprite;

        return sprite ? { file: sprite, cells: { cols: 1, rows: 1 } } : null;
    }

    const file = stampVariants(style, stamp.t)[stamp.v];

    return file ? { file } : null;
}

export const STAMP_BLOCKING: Readonly<Record<StampType, { sight?: true }>> = {
    tree: { sight: true },
    'tree-pine': { sight: true },
    'tree-oak': { sight: true },
    pillar: { sight: true },
    statue: {},
    rock: {},
    boulder: {},
    ruin: {},
};
