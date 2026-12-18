export const WORLD_CHANNELS = [
    'land',
    'forest',
    'mount',
    'desert',
    'snow',
    'swamp',
    'jungle',
    'savanna',
    'volcanic',
    'blizzard',
    'hell',
    'shallow',
    'deep',
    'ice',
    'cursed',
    'lagoon',
] as const;

/** The 11-channel layout saved before the water channels were appended. */
export const LEGACY_WORLD_CHANNEL_COUNT = 11;

export type WorldChannel = (typeof WORLD_CHANNELS)[number];

export const WORLD_MASK_COUNT = 4;

export const worldSlot = (c: WorldChannel) => {
    const i = WORLD_CHANNELS.indexOf(c);

    return { mask: i >> 2, channel: i & 3 };
};

export const WORLD_REF_EDGE = 1536;

export const PROTO_MASK_EDGE = 768;

export const WORLD_SCALES = [1, 2, 3, 4] as const;

export type WorldScale = (typeof WORLD_SCALES)[number];

export const DEFAULT_NEW_WORLD_SCALE: WorldScale = 3;

export const worldScaleOf = (scene: { worldScale?: number }): WorldScale =>
    (WORLD_SCALES as readonly number[]).includes(scene.worldScale ?? 1) ? ((scene.worldScale ?? 1) as WorldScale) : 1;

/** Ref-px per scene unit; the reference edge grows with the scale so symbols and detail shrink relative to the map. */
export const refScale = (size: { w: number; h: number }, worldScale: number = 1) =>
    (WORLD_REF_EDGE * worldScale) / Math.max(size.w, size.h, 1);

export const refScaleOf = (scene: { size: { w: number; h: number }; worldScale?: number }) =>
    refScale(scene.size, worldScaleOf(scene));

/** Land blur is kept fine-grained at high scales: the mask resolution does not grow with the world. */
export const LAND_BLUR_MIN_SIGMA = 0.75;

export const GROUND_CHANNELS = ['desert', 'snow', 'swamp', 'jungle', 'savanna', 'volcanic'] as const;

export const WATER_CHANNELS = ['shallow', 'deep', 'ice', 'cursed', 'lagoon'] as const;

export const WORLD_FX_CHANNELS = ['blizzard', 'hell'] as const;

export const NATURE_BRUSHES = ['forest', 'mount'] as const;

export type GroundChannel = (typeof GROUND_CHANNELS)[number];

export type WaterChannel = (typeof WATER_CHANNELS)[number];

export type WorldFxChannel = (typeof WORLD_FX_CHANNELS)[number];

export type NatureBrush = (typeof NATURE_BRUSHES)[number];

// Blur sigma in prototype mask px (768): land at three scales, then per channel.
export const WORLD_BLUR = {
    land: [1, 9, 32],
    desert: 5,
    snow: 5,
    forest: 3,
    mount: 3,
    swamp: 5,
    jungle: 5,
    savanna: 5,
    volcanic: 5,
    hell: 8,
    blizzard: 10,
    shallow: 6,
    deep: 6,
    ice: 6,
    cursed: 6,
    lagoon: 6,
} as const;

export const WORLD_TEXTURES = {
    grass: 'jungle-floor-2',
    grass2: 'savanna-grass-1',
    desert: 'desert-dunes-2',
    snow: 'tundra-1',
    sea: 'sea-floor-1',
    rock: 'volcanic-rock-1',
    bog: 'peat-bog-1',
    road: 'dirt-road-1',
} as const;

export const WORLD_SYMBOLS = [
    'castle',
    'city',
    'town',
    'village',
    'tower',
    'ruins',
    'volcano',
    'palm',
    'hill',
    'tree-dead',
] as const;

export const BAKE_TIME = 6;

export const ANIM_MASK_MAX_PX = 512;

export const SEA_STAMP_CATEGORIES = ['ship', 'sea-monster', 'sea-rocks', 'lighthouse'] as const;
