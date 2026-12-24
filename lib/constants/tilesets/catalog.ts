import type { MapSpellEffect, TileDefinition } from './types';

import type { TileLayer } from '@/lib/utils/battle/tiles/types';

type Footprint = TileDefinition['footprint'];

interface Seed {
    key: string;
    layer: TileLayer;
    footprint?: Footprint;
    passable?: boolean;
    nameKey?: string;
    assetFile?: string;
    assetUrl?: string;
    effectKind?: MapSpellEffect;
    source?: TileDefinition['source'];
    license?: string;
    autotile?: TileDefinition['autotile'];
}

const ONE: Footprint = { cols: 1, rows: 1 };

const WIDE: Footprint = { cols: 2, rows: 1 };

const BIG: Footprint = { cols: 2, rows: 2 };

const NAME_PREFIX = 'maps.editor.tiles.name.';

const GROUND_FAMILIES: readonly (readonly [string, number?])[] = [
    ['acid-pool'],
    ['bone-ash'],
    ['brick-floor'],
    ['carpet-red'],
    ['cave-floor'],
    ['checker-tile'],
    ['cobblestone'],
    ['cracked-flagstone'],
    ['dirt-path'],
    ['dirt'],
    ['farmland'],
    ['forest-floor'],
    ['grass', 2],
    ['gravel'],
    ['ice'],
    ['lava'],
    ['magic-glyphs'],
    ['marble-tile'],
    ['mossy-stone'],
    ['mud'],
    ['rubble'],
    ['sand'],
    ['snow'],
    ['stone-floor', 2],
    ['swamp'],
    ['tall-grass'],
    ['water-deep'],
    ['water-shallow'],
    ['wood-planks-light'],
    ['wood-planks', 2],
];

const LEGACY_GROUND: Seed[] = [
    ['stone-floor', 'stoneFloor'],
    ['grass', 'grass'],
    ['wood-planks', 'woodPlanks'],
].map(([key, name]) => ({
    key,
    layer: 'ground',
    nameKey: `battle.tiles.${name}`,
    assetFile: `tiles_${key}_1.png`,
}));

const groundSeeds = (): Seed[] =>
    GROUND_FAMILIES.flatMap(([base, from = 1]) =>
        [1, 2, 3]
            .filter((n) => n >= from)
            .map((n) => ({
                key: `${base}-${n}`,
                layer: 'ground' as const,
            }))
    );

const WALL_FILLS = ['brick', 'cave', 'hedge', 'ice', 'wood'];

const OBJECTS: readonly (readonly [string, Footprint?, boolean?])[] = [
    ['altar'],
    ['anvil'],
    ['bed', WIDE],
    ['blood-stain', ONE, true],
    ['bones', ONE, true],
    ['bookshelf'],
    ['boulder'],
    ['brazier'],
    ['bush'],
    ['campfire'],
    ['cart', WIDE],
    ['cauldron'],
    ['chair'],
    ['chest-closed'],
    ['chest-open'],
    ['cobweb', ONE, true],
    ['crate'],
    ['fountain', BIG],
    ['grave'],
    ['pillar'],
    ['rock-small'],
    ['rubble-pile'],
    ['stairs-down', ONE, true],
    ['stairs-up', ONE, true],
    ['statue'],
    ['stool'],
    ['table-long', WIDE],
    ['table-round'],
    ['tent', BIG],
    ['trapdoor'],
    ['treasure-pile'],
    ['tree-oak', BIG],
    ['tree-pine', BIG],
    ['well'],
];

const EDGE_ART = [
    'bars-iron',
    'door-iron-closed',
    'door-iron-open',
    'door-wood-open',
    'portcullis',
    'window',
];

const EFFECTS: readonly (readonly [string, MapSpellEffect])[] = [
    ['smoke', 'curse'],
    ['flame', 'fire'],
    ['glow', 'holy'],
    ['frost', 'frost'],
    ['plague', 'plague'],
    ['blood', 'blood'],
    ['stun', 'stun'],
    ['nature', 'nature'],
    ['storm', 'storm'],
    ['gold', 'gold'],
    ['life', 'life'],
];

const TEXTURE_DIR = '/assets/textures';

const TEXTURES: readonly (readonly [string, TileLayer, string])[] = [
    ['floor-tiles074', 'ground', 'Tiles074'],
    ['floor-marble006', 'ground', 'Marble006'],
    ['floor-lava004', 'ground', 'Lava004'],
    ['wall-bricks059', 'wallfill', 'Bricks059'],
    ['wall-rock030', 'wallfill', 'Rock030'],
];

const textureSeeds = (): Seed[] =>
    TEXTURES.map(([key, layer]) => ({
        key,
        layer,
        assetFile: `${key}.webp`,
        assetUrl: `${TEXTURE_DIR}/${key}.webp`,
    }));

export const GENERATED_TEXTURES: readonly (readonly [
    family: string,
    layer: 'ground' | 'wallfill',
    variants: number,
])[] = [
    ['desert-dunes', 'ground', 3],
    ['cracked-earth', 'ground', 2],
    ['savanna-grass', 'ground', 3],
    ['jungle-floor', 'ground', 2],
    ['peat-bog', 'ground', 1],
    ['tundra', 'ground', 3],
    ['volcanic-rock', 'ground', 3],
    ['ash-field', 'ground', 1],
    ['dirt-road', 'ground', 1],
    ['street-cobble', 'ground', 3],
    ['ruins-floor', 'ground', 3],
    ['dungeon-dark-stone', 'ground', 3],
    ['water-murky', 'ground', 1],
    ['sewer-water', 'ground', 2],
    ['sea-floor', 'ground', 2],
    ['sewer-floor', 'ground', 1],
    ['mine-floor', 'ground', 2],
    ['crystal-floor', 'ground', 3],
    ['glow-moss', 'ground', 1],
    ['wall-mine-timber', 'wallfill', 1],
    ['wall-stone-ruin', 'wallfill', 1],
    ['wall-crystal', 'wallfill', 2],
    ['wall-earthen', 'wallfill', 2],
    ['wall-ice-cave', 'wallfill', 2],
    ['wall-castle', 'wallfill', 2],
    ['wall-sewer', 'wallfill', 1],
    ['wall-dungeon-dark', 'wallfill', 2],
];

const CC0_GENERATED_KEYS = new Set([
    'cracked-earth-2',
    'ruins-floor-1',
    'ruins-floor-2',
]);

const generatedTextureSeeds = (): Seed[] =>
    GENERATED_TEXTURES.flatMap(([family, layer, variants]) =>
        Array.from({ length: variants }, (_, i) => {
            const key = `${family}-${i + 1}`;

            return {
                key,
                layer,
                assetFile: `${key}.webp`,
                assetUrl: `${TEXTURE_DIR}/${key}.webp`,
                ...(CC0_GENERATED_KEYS.has(key)
                    ? {}
                    : {
                          source: 'generated' as const,
                          license: 'Proprietary generated asset',
                      }),
                autotile:
                    layer === 'ground' && !CC0_GENERATED_KEYS.has(key)
                        ? 'ground-16'
                        : 'none',
            } satisfies Seed;
        })
    );

const SEEDS: Seed[] = [
    ...LEGACY_GROUND,
    {
        key: 'stone-wall-fill',
        layer: 'wallfill',
        nameKey: 'battle.tiles.stoneWall',
        assetFile: 'tiles_wall-stone.png',
    },
    {
        key: 'barrel',
        layer: 'objects',
        nameKey: 'battle.tiles.barrel',
        assetFile: 'tiles_barrel.png',
    },
    {
        key: 'closed-wood-door',
        layer: 'edge-art',
        nameKey: 'battle.tiles.closedWoodDoor',
        assetFile: 'tiles_door-wood-closed-cell.png',
    },
    ...groundSeeds(),
    ...WALL_FILLS.map((name) => ({
        key: `wall-${name}`,
        layer: 'wallfill' as const,
    })),
    ...OBJECTS.map(([key, footprint, passable]) => ({
        key,
        layer: 'objects' as const,
        footprint,
        passable,
    })),
    ...EDGE_ART.map((key) => ({
        key,
        layer: 'edge-art' as const,
        ...(key === 'door-wood-open' && {
            assetFile: 'tiles_door-wood-open-cell.png',
        }),
    })),
    ...EFFECTS.map(([name, effectKind]) => ({
        key: `${name}-effect`,
        layer: 'effects' as const,
        effectKind,
    })),
    ...textureSeeds(),
    ...generatedTextureSeeds(),
];

const assetOf = (key: string, layer: TileLayer): string =>
    `tiles_${layer === 'ground' ? key.replace(/-(\d+)$/, '_$1') : key}.png`;

export function toDefinition(seed: Seed, index: number): TileDefinition {
    const { key, layer, effectKind } = seed;

    const solid = layer === 'objects' && !seed.passable;

    const source = seed.source ?? (seed.assetUrl ? 'cc0' : 'generated');

    return {
        id: index + 1,
        key,
        nameKey: seed.nameKey ?? `${NAME_PREFIX}${key}`,
        layer,
        assetFile:
            layer === 'effects'
                ? null
                : (seed.assetFile ?? assetOf(key, layer)),
        ...(seed.assetUrl && { assetUrl: seed.assetUrl }),
        source,
        license:
            seed.license ??
            (source === 'cc0'
                ? 'CC0 1.0 (ambientCG)'
                : layer === 'effects'
                  ? 'Procedural CSS spell effect'
                  : 'Proprietary generated asset'),
        ...(source === 'cc0' && { attribution: 'ambientCG.com' }),
        footprint: seed.footprint ?? ONE,
        autotile:
            seed.autotile ??
            (layer === 'ground' && !seed.assetUrl ? 'ground-16' : 'none'),
        blocks: solid,
        blocksSight: solid,
        ...(effectKind && { effectKind }),
    };
}

const ASSET_DIRECTORY: Partial<Record<TileLayer, string>> = {
    ground: 'ground',
    wallfill: 'wallfill',
    objects: 'objects',
    'edge-art': 'edges',
};

export function tileAssetPath(def: TileDefinition): string {
    if (def.assetUrl) return def.assetUrl;

    const directory = ASSET_DIRECTORY[def.layer];

    if (!directory || !def.assetFile)
        throw new Error('Tile has no raster asset');

    return `/assets/battle-tiles/${directory}/${def.assetFile}`;
}

export const TILE_CATALOG: readonly TileDefinition[] = SEEDS.map(toDefinition);

/** One object for every reader: derived cells are cached by its identity. */
export const TILE_BY_ID: Readonly<Record<number, TileDefinition | undefined>> =
    Object.fromEntries(TILE_CATALOG.map((tile) => [tile.id, tile]));

export function tileDefinition(id: number): TileDefinition | undefined {
    return TILE_BY_ID[id];
}

export function validateTileIdsForLayer(
    ids: Uint16Array,
    layer: TileLayer
): void {
    for (const id of ids) {
        if (id === 0) continue;

        const tile = tileDefinition(id);

        if (!tile || tile.layer !== layer)
            throw new Error(`Tile id ${id} is not valid in layer ${layer}`);
    }
}
