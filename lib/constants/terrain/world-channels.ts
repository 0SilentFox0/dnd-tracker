import type { AtlasTone, StampLook, TerrainScene } from '@/types/maps/terrain';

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
    'badlands',
    'ash',
    'steppe',
    'glowmoss',
    'crystal',
    'fog',
    'storm',
    'sandstorm',
    'arcane',
    'hills',
    'cloud',
    'necrotic',
    'cave',
] as const;

/** Channel counts of layouts saved before channels were appended (prefixes of WORLD_CHANNELS). */
export const LEGACY_WORLD_CHANNEL_COUNTS = [11, 16, 21, 25, 27] as const;

export type WorldChannel = (typeof WORLD_CHANNELS)[number];

export const WORLD_MASK_COUNT = 8;

export const worldSlot = (c: WorldChannel) => {
    const i = WORLD_CHANNELS.indexOf(c);

    return { mask: i >> 2, channel: i & 3 };
};

export const WORLD_REF_EDGE = 1536;

export const PROTO_MASK_EDGE = 768;

export const stampLookOf = (scene: { stampLook?: StampLook }): StampLook => scene.stampLook ?? 'painted';

export const atlasToneOf = (scene: Pick<TerrainScene, 'mode' | 'style' | 'stampLook' | 'atlasTone'>): AtlasTone =>
    scene.mode === 'world' && scene.style === 'color' && stampLookOf(scene) === 'painted' ? (scene.atlasTone ?? 'inkarnate') : 'inkarnate';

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

export const GROUND_CHANNELS = [
    'desert',
    'snow',
    'swamp',
    'jungle',
    'savanna',
    'volcanic',
    'badlands',
    'ash',
    'steppe',
    'glowmoss',
    'crystal',
    'necrotic',
    'cave',
] as const;

export const WATER_CHANNELS = ['shallow', 'deep', 'ice', 'cursed', 'lagoon'] as const;

export const WORLD_FX_CHANNELS = ['blizzard', 'hell', 'fog', 'storm', 'sandstorm', 'arcane', 'cloud'] as const;

export const NATURE_BRUSHES = ['forest', 'mount', 'hills'] as const;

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
    badlands: 5,
    ash: 5,
    steppe: 5,
    glowmoss: 5,
    crystal: 5,
    fog: 10,
    storm: 9,
    sandstorm: 8,
    arcane: 8,
    hills: 6,
    cloud: 12,
    necrotic: 5,
    cave: 5,
} as const;

/** Texture files by role; every ground texture is also a layer of the `uGround` array (see WORLD_GROUND_LAYERS). */
export const WORLD_TEXTURES = {
    sea: 'sea-floor-1',
    road: 'dirt-road-1',
} as const;

export const WORLD_GROUND_LAYERS = [
    'jungle-floor-2',
    'savanna-grass-1',
    'desert-dunes-2',
    'tundra-1',
    'peat-bog-1',
    'jungle-floor-1',
    'savanna-grass-2',
    'volcanic-rock-2',
    'cracked-earth-1',
    'cracked-earth-2',
    'ash-field-1',
    'tundra-2',
    'tundra-3',
    'glow-moss-1',
    'crystal-floor-1',
    'crystal-floor-2',
    'crystal-floor-3',
    'volcanic-rock-1',
    'dungeon-dark-stone-1',
] as const;

export const GROUND_LAYER_EDGE = 512;

/** Every texture file the world pass loads. */
export const WORLD_TEXTURE_FILES: readonly string[] = [...Object.values(WORLD_TEXTURES), ...WORLD_GROUND_LAYERS];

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

export const WM_CATEGORIES = [
    'wm-city',
    'wm-town',
    'wm-village',
    'wm-castle',
    'wm-ruins',
    'wm-port',
    'wm-temple',
    'wm-tower',
    'wm-hill',
    'wm-castle-necro',
    'wm-castle-dwarf',
    'wm-castle-elf',
    'wm-palace-east',
    'wm-camp-orc',
    'wm-compass',
] as const;

/** Painted-look replacements for schematic symbols; used only when the catalog carries the wm category. */
export const PAINTED_SYMBOL_ALIAS: Readonly<Record<string, string>> = {
    city: 'wm-city',
    town: 'wm-town',
    village: 'wm-village',
    castle: 'wm-castle',
    ruins: 'wm-ruins',
    tower: 'wm-tower',
    hill: 'wm-hill',
};

/** Painted-only symbols with no schematic counterpart (compass is decoration, not a placeable symbol). */
export const PAINTED_EXTRA_SYMBOLS = [
    'wm-port',
    'wm-temple',
    'wm-castle-necro',
    'wm-castle-dwarf',
    'wm-castle-elf',
    'wm-palace-east',
    'wm-camp-orc',
] as const;

export const BAKE_TIME = 6;

export const ANIM_MASK_MAX_PX = 512;

export const SEA_STAMP_CATEGORIES = ['ship', 'sea-monster', 'sea-rocks', 'lighthouse'] as const;
