import type { GenBiome, GenDensity, GenSite, GenTimeOfDay } from './types';

export interface BiomePoolEntry {
    stamp: string;
    weight: number;
}

export interface BiomeDef {
    ground: readonly { family: string; weight: number }[];
    water: { deep: string; shallow: string };
    roadFamily: string;
    /** floor family of a camp glade */
    clearing: string;
    pool: readonly BiomePoolEntry[];
    /** fraction of free cells filled at density 'normal' */
    baseCover: number;
    densityFactor: Record<GenDensity, number>;
    /** AMBIENT_TINTS ids; absent = the default for the time of day */
    ambientTint: Partial<Record<GenTimeOfDay, string>>;
    /** 'none' is always allowed */
    sites: readonly GenSite[];
}

const DENSITY: Record<GenDensity, number> = { sparse: 0.5, normal: 1, dense: 1.7 };

// the teal 'water-shallow' art clashes with every ground, so banks are muted tones that sit with the ground palette
const MUDDY_WATER = { deep: 'water-deep', shallow: 'mud-3' };

const SANDY_WATER = { deep: 'water-deep', shallow: 'sand-2' };

export const BIOMES: Record<GenBiome, BiomeDef> = {
    forest: {
        ground: [
            { family: 'forest-floor-1', weight: 4 },
            { family: 'forest-floor-2', weight: 2 },
            { family: 'grass-3', weight: 3 },
        ],
        water: MUDDY_WATER,
        roadFamily: 'dirt-path',
        clearing: 'grass',
        pool: [
            { stamp: 'tree-oak', weight: 5 },
            { stamp: 'tree-pine', weight: 4 },
            { stamp: 'bush', weight: 3 },
            { stamp: 'boulder', weight: 1 },
            { stamp: 'rock-small', weight: 1 },
        ],
        baseCover: 0.22,
        densityFactor: DENSITY,
        ambientTint: {},
        sites: ['camp'],
    },
    meadow: {
        ground: [
            { family: 'grass', weight: 8 },
            { family: 'tall-grass-1', weight: 1 },
        ],
        water: SANDY_WATER,
        roadFamily: 'dirt-path',
        clearing: 'dirt',
        pool: [
            { stamp: 'bush', weight: 3 },
            { stamp: 'rock-small', weight: 2 },
            { stamp: 'boulder', weight: 1 },
            { stamp: 'tree-oak', weight: 1 },
        ],
        baseCover: 0.07,
        densityFactor: DENSITY,
        ambientTint: {},
        sites: ['camp', 'village'],
    },
    swamp: {
        ground: [
            { family: 'swamp-1', weight: 3 },
            { family: 'swamp-3', weight: 2 },
            { family: 'mud-3', weight: 2 },
            { family: 'grass-3', weight: 1 },
        ],
        water: MUDDY_WATER,
        roadFamily: 'dirt-path',
        clearing: 'dirt',
        pool: [
            { stamp: 'tree-oak', weight: 3 },
            { stamp: 'bush', weight: 3 },
            { stamp: 'rock-small', weight: 1 },
        ],
        baseCover: 0.12,
        densityFactor: DENSITY,
        ambientTint: { dusk: 'swamp', night: 'swamp' },
        sites: ['camp'],
    },
    snow: {
        ground: [
            { family: 'snow-1', weight: 3 },
            { family: 'snow-2', weight: 3 },
            { family: 'snow-3', weight: 1 },
            { family: 'ice-2', weight: 1 },
        ],
        water: { deep: 'water-deep', shallow: 'ice-2' },
        roadFamily: 'gravel',
        clearing: 'gravel',
        pool: [
            { stamp: 'tree-pine', weight: 4 },
            { stamp: 'boulder', weight: 2 },
            { stamp: 'rock-small', weight: 2 },
        ],
        baseCover: 0.1,
        densityFactor: DENSITY,
        ambientTint: {},
        sites: ['camp', 'village'],
    },
};
