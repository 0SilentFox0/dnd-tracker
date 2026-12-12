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

const WATER = { deep: 'water-deep', shallow: 'water-shallow' };

export const BIOMES: Record<GenBiome, BiomeDef> = {
    forest: {
        ground: [
            { family: 'forest-floor', weight: 5 },
            { family: 'grass', weight: 3 },
            { family: 'dirt', weight: 1 },
        ],
        water: WATER,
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
            { family: 'grass', weight: 5 },
            { family: 'tall-grass', weight: 3 },
            { family: 'dirt', weight: 1 },
        ],
        water: WATER,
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
            { family: 'swamp', weight: 4 },
            { family: 'mud', weight: 3 },
            { family: 'grass', weight: 1 },
        ],
        water: WATER,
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
            { family: 'snow', weight: 5 },
            { family: 'gravel', weight: 1 },
            { family: 'ice', weight: 1 },
        ],
        water: { deep: 'water-deep', shallow: 'ice' },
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
