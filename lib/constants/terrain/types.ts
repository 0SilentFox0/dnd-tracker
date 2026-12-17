import type { MaterialAnimation } from '@/lib/constants/map-art/materials';
import type { TerrainDamage } from '@/types/battle-grid';
import type { MaterialId, TerrainMode } from '@/types/terrain';

export interface MaterialLook {
    texture: string;
    palette: [string, string, string];
    edge: 'coast' | 'soft' | 'rock' | 'none';
    shadow?: number;
}

export interface TerrainMaterial {
    id: MaterialId;
    modes: TerrainMode[];
    look: { color: MaterialLook; ink: MaterialLook };
    anim?: MaterialAnimation;
    /** Drawn only on buildings; never offered as a paintable ground. */
    roofOnly?: true;
    /** Overrides the pulse heuristic of `animKindOf`. */
    animKind?: 'water' | 'lava';
    battle?: {
        blocks?: true;
        blocksSight?: true;
        difficult?: true;
        obscured?: true;
        cover?: 'half' | 'threeQuarters';
        damage?: TerrainDamage;
    };
}

export interface StampCategory {
    variants: string[];
    baseScale: number;
    footprint: number;
}

export type StampCatalogData = Record<
    'color' | 'ink',
    Record<string, StampCategory>
>;
