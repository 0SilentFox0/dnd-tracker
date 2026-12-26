export const MAP_BIOMES = [
    'coastal',
    'desert',
    'rocky',
    'tundra',
    'wetland',
    'woodland',
] as const;

export type MapBiome = (typeof MAP_BIOMES)[number];
