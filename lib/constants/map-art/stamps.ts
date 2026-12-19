import type { StampBiome, StampDef } from './stamp-types';
import { STAMP_DATA } from './stamps-data';
import { TERRAIN_STAMPS, terrainStampDef } from './terrain-stamps';

export type {
    StampBiome,
    StampBlocks,
    StampDef,
    StampLayer,
} from './stamp-types';

export const STAMP_BIOMES: readonly StampBiome[] = [
    'dungeon',
    'building',
    'nature',
    'settlement',
    'terrain',
    'decor',
];

export const STAMPS: readonly StampDef[] = STAMP_DATA;

/** Legacy map-art stamps plus the terrain colour catalog (`terrain:<category>/<NN>`). */
export const PALETTE_STAMPS: readonly StampDef[] = [...STAMPS, ...TERRAIN_STAMPS];

const BY_ID: ReadonlyMap<string, StampDef> = new Map(
    STAMPS.map((d) => [d.id, d])
);

export const stampDef = (id: string): StampDef | undefined =>
    BY_ID.get(id) ?? terrainStampDef(id);

export const isStampId = (id: string): boolean => stampDef(id) !== undefined;

export const isWaterStamp = (def: StampDef): boolean =>
    def.water === true || def.category === 'water';
