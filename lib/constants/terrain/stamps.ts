import { STAMP_DATA } from '@/lib/constants/terrain/stamps-data';
import type { StampCatalogData } from '@/lib/constants/terrain/types';
import type { StampType, TerrainStyle } from '@/types/terrain';

export const STAMP_CATALOG: StampCatalogData = STAMP_DATA;

export const STAMP_REF_SIZE = 2048;

/** Stamp type ids saved before the catalog existed. */
const LEGACY_TYPES: Record<string, string> = { forest: 'tree' };

export function stampVariants(style: TerrainStyle, type: StampType): string[] {
    return STAMP_CATALOG[style][type]?.variants ?? STAMP_CATALOG[style][LEGACY_TYPES[type]]?.variants ?? [];
}
