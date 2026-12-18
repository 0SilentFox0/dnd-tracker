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
] as const;

export type WorldChannel = (typeof WORLD_CHANNELS)[number];

export const WORLD_MASK_COUNT = 3;

export const worldSlot = (c: WorldChannel) => {
    const i = WORLD_CHANNELS.indexOf(c);

    return { mask: i >> 2, channel: i & 3 };
};

export const WORLD_REF_EDGE = 1536;

export const PROTO_MASK_EDGE = 768;

export const refScale = (size: { w: number; h: number }) =>
    WORLD_REF_EDGE / Math.max(size.w, size.h, 1);

export type WorldBrushId = 'land' | 'sea' | Exclude<WorldChannel, 'land'>;

export const WORLD_BRUSHES: readonly WorldBrushId[] = [
    'land',
    'sea',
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
];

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
