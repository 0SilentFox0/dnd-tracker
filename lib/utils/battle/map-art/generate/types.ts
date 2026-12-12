export type GenBiome = 'forest' | 'meadow' | 'swamp' | 'snow';

export type GenSite = 'none' | 'camp' | 'village';

export type GenDensity = 'sparse' | 'normal' | 'dense';

export type GenTimeOfDay = 'day' | 'dusk' | 'night';

export interface GenParams {
    biome: GenBiome;
    site: GenSite;
    seed: number;
    density: GenDensity;
    water: boolean;
    road: boolean;
    timeOfDay: GenTimeOfDay;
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
