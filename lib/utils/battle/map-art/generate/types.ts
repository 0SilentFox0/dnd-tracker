import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';

export type GenBiome = 'forest' | 'meadow' | 'swamp' | 'snow';

export type GenSite = 'none' | 'camp' | 'village';

export type GenDensity = 'sparse' | 'normal' | 'dense';

export type GenTimeOfDay = 'day' | 'dusk' | 'night';

/** Optional per-seed variety knobs; absent = the original fixed-weight generator. */
export interface GenVariety {
    /** value-noise octaves, 2..6 */
    octaves: number;
    /** share of each `BiomeDef.ground` family, sums to 1 */
    shares: number[];
    /** multiplier on the scatter target, 0.4..1.8 */
    stampFactor: number;
}

export interface GenParams {
    biome: GenBiome;
    site: GenSite;
    seed: number;
    density: GenDensity;
    water: boolean;
    road: boolean;
    timeOfDay: GenTimeOfDay;
    variety?: GenVariety;
}

export type GenIssueCode =
    | 'gridNotSquare'
    | 'sizeOutOfRange'
    | 'villageNeedsRoad'
    | 'siteNotAllowed';

export interface GenIssue {
    code: GenIssueCode;
}

export const GEN_DEFAULTS: GenParams = {
    biome: 'forest',
    site: 'none',
    seed: 1,
    density: 'normal',
    water: false,
    road: false,
    timeOfDay: 'day',
};

export const GEN_BIOMES: readonly GenBiome[] = ['forest', 'meadow', 'swamp', 'snow'];

export const GEN_SITES: readonly GenSite[] = ['none', 'camp', 'village'];

export const GEN_DENSITIES: readonly GenDensity[] = ['sparse', 'normal', 'dense'];

export const GEN_TIMES: readonly GenTimeOfDay[] = ['day', 'dusk', 'night'];

export const GEN_SIDE = {
    min: MAP_LIMITS.minSide,
    max: MAP_LIMITS.battleMaxSide,
    initial: 30,
} as const;

export const GEN_SEED_MAX = 2 ** 32 - 1;

export const GEN_DEFAULT_DIMS: MapDims = {
    cols: GEN_SIDE.initial,
    rows: GEN_SIDE.initial,
    gridType: 'square',
};
