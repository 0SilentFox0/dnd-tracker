import { STAMP_DATA } from '@/lib/constants/terrain/stamps-data';
import type { StampCatalogData } from '@/lib/constants/terrain/types';
import type { StampType, TerrainStyle } from '@/types/terrain';

export const STAMP_CATALOG: StampCatalogData = STAMP_DATA;

export function stampVariants(style: TerrainStyle, type: StampType): string[] {
    return STAMP_CATALOG[style][type]?.variants ?? [];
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
