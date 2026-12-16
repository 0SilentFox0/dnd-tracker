import type { TileDefinition } from '@/lib/constants/tilesets/types';

export const TEXTURE_GROUPS = [
    'stone',
    'earth',
    'vegetation',
    'water',
    'ice-snow',
    'fire',
    'interior',
    'magic',
    'walls',
] as const;

export type TextureGroupId = (typeof TEXTURE_GROUPS)[number];

const FAMILIES: Readonly<Record<Exclude<TextureGroupId, 'walls'>, readonly string[]>> = {
    stone: [
        'stone-floor',
        'cobblestone',
        'cracked-flagstone',
        'brick-floor',
        'checker-tile',
        'marble-tile',
        'mossy-stone',
        'street-cobble',
        'ruins-floor',
        'dungeon-dark-stone',
        'volcanic-rock',
        'floor-tiles074',
        'floor-marble006',
        'cave-floor',
        'sewer-floor',
        'mine-floor',
    ],
    earth: [
        'dirt',
        'dirt-path',
        'dirt-road',
        'mud',
        'sand',
        'gravel',
        'desert-dunes',
        'cracked-earth',
        'savanna-grass',
        'tundra',
        'farmland',
        'rubble',
    ],
    vegetation: [
        'grass',
        'tall-grass',
        'forest-floor',
        'jungle-floor',
        'swamp',
        'peat-bog',
    ],
    water: [
        'water-shallow',
        'water-deep',
        'acid-pool',
        'water-murky',
        'sewer-water',
        'sea-floor',
    ],
    'ice-snow': ['ice', 'snow'],
    fire: ['lava', 'floor-lava004', 'ash-field', 'bone-ash'],
    interior: ['wood-planks', 'wood-planks-light', 'carpet-red'],
    magic: ['magic-glyphs', 'crystal-floor', 'glow-moss'],
};

const GROUP_BY_FAMILY: ReadonlyMap<string, TextureGroupId> = new Map(
    (Object.entries(FAMILIES) as [TextureGroupId, readonly string[]][]).flatMap(
        ([group, families]) => families.map((family) => [family, group] as const)
    )
);

export const textureFamilyOf = (key: string): string => key.replace(/-\d+$/, '');

export const textureGroupOf = (tile: TileDefinition): TextureGroupId | null =>
    tile.layer === 'wallfill'
        ? 'walls'
        : (GROUP_BY_FAMILY.get(textureFamilyOf(tile.key)) ?? null);
