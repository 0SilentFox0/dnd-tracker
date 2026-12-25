// Apart from `materials.ts`: the look of a map is in every route graph, the tile catalog must not be.
export const DEFAULT_ART = {
    wall: 'stone',
    door: 'wood',
    bars: 'bars-iron',
    /** `stone-floor` of the tile catalog */
    floor: 1,
} as const;
