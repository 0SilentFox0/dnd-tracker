export type StampBiome = 'dungeon' | 'building' | 'nature' | 'settlement' | 'terrain' | 'decor';

export type StampLayer = 'decal' | 'object' | 'canopy';

export interface StampBlocks {
    shape: 'rect' | 'ellipse';
    w: number;
    h: number;
}

export interface StampDef {
    id: string;
    biome: StampBiome;
    category: string;
    nameKey: string;
    file: string;
    cols: number;
    rows: number;
    layer: StampLayer;
    shadow: 'none' | 'soft' | 'hard';
    blocks?: StampBlocks;
    sight?: true;
    priority: 1 | 2;
    /** Draw the image fitted into the cols x rows box instead of stretching it (terrain sprites vary in aspect). */
    contain?: true;
    water?: true;
    /** Zero-based variant within a terrain category; shown next to the name. */
    variant?: number;
}
