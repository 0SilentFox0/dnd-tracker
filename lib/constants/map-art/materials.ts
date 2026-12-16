import { TILE_CATALOG, tileAssetPath } from '@/lib/constants/tilesets/catalog';
import type { TileDefinition } from '@/lib/constants/tilesets/types';
import type { OpeningKind } from '@/types/battle-map';

export interface MaterialAnimation {
    speed: number;
    pulse: number;
    emission?: string;
}

export interface FloorMaterial {
    code: number;
    key: string;
    texture: string;
    animation?: MaterialAnimation;
}

export interface WallMaterial {
    id: string;
    texture: string;
}

export interface OpeningMaterial {
    id: string;
    kind: OpeningKind;
    sprite: string | null;
}

export interface BlockedMaterial {
    id: string;
    sprite: string;
}

const defByKey = (key: string): TileDefinition => {
    const def = TILE_CATALOG.find((tile) => tile.key === key);

    if (!def) throw new Error(`Unknown tile key ${key}`);

    return def;
};

const texture = (key: string): string => tileAssetPath(defByKey(key));

const lava: MaterialAnimation = { speed: 0.03, pulse: 0.12 };

const shallow: MaterialAnimation = { speed: 0.02, pulse: 0 };

const deep: MaterialAnimation = { speed: 0.012, pulse: 0 };

const ANIMATIONS: Readonly<Record<string, MaterialAnimation>> = {
    'floor-lava004': {
        speed: 0.035,
        pulse: 0.3,
        emission: '/assets/textures/floor-lava004-emission.webp',
    },
    'lava-1': lava,
    'lava-2': lava,
    'lava-3': lava,
    'water-shallow-1': shallow,
    'water-shallow-2': shallow,
    'water-shallow-3': shallow,
    'water-deep-1': deep,
    'water-deep-2': deep,
    'water-deep-3': deep,
    'water-murky-1': shallow,
    'sewer-water-1': deep,
    'sewer-water-2': deep,
};

export const FLOOR_MATERIALS: readonly FloorMaterial[] = TILE_CATALOG.filter(
    (tile) => tile.layer === 'ground' || tile.layer === 'wallfill'
).map((tile) => ({
    code: tile.id,
    key: tile.key,
    texture: tileAssetPath(tile),
    animation: ANIMATIONS[tile.key],
}));

export const WALL_MATERIALS: readonly WallMaterial[] = [
    ['stone', 'stone-wall-fill'],
    ['brick', 'wall-brick'],
    ['cave', 'wall-cave'],
    ['hedge', 'wall-hedge'],
    ['ice', 'wall-ice'],
    ['wood', 'wall-wood'],
    ['bricks059', 'wall-bricks059'],
    ['rock030', 'wall-rock030'],
    ['mine-timber-1', 'wall-mine-timber-1'],
    ['stone-ruin-1', 'wall-stone-ruin-1'],
    ['crystal-1', 'wall-crystal-1'],
    ['crystal-2', 'wall-crystal-2'],
    ['earthen-1', 'wall-earthen-1'],
    ['earthen-2', 'wall-earthen-2'],
    ['ice-cave-1', 'wall-ice-cave-1'],
    ['ice-cave-2', 'wall-ice-cave-2'],
    ['castle-1', 'wall-castle-1'],
    ['castle-2', 'wall-castle-2'],
    ['sewer-1', 'wall-sewer-1'],
    ['dungeon-dark-1', 'wall-dungeon-dark-1'],
    ['dungeon-dark-2', 'wall-dungeon-dark-2'],
].map(([id, key]) => ({ id, texture: texture(key) }));

export const OPENING_MATERIALS: readonly OpeningMaterial[] = [
    { id: 'wood', kind: 'door', sprite: null },
    { id: 'iron', kind: 'door', sprite: null },
    { id: 'window', kind: 'window', sprite: texture('window') },
    { id: 'bars-iron', kind: 'bars', sprite: texture('bars-iron') },
    { id: 'portcullis', kind: 'portcullis', sprite: texture('portcullis') },
];

export const BLOCKED_MATERIALS: readonly BlockedMaterial[] = [
    ['rubble', 'rubble-pile'],
    ['boulder', 'boulder'],
    ['rock', 'rock-small'],
].map(([id, key]) => ({ id, sprite: texture(key) }));

export const DEFAULT_ART = {
    wall: 'stone',
    door: 'wood',
    bars: 'bars-iron',
    floor: defByKey('stone-floor').id,
} as const;

const floorByCode = new Map(FLOOR_MATERIALS.map((m) => [m.code, m]));

export const floorMaterial = (code: number): FloorMaterial | undefined =>
    floorByCode.get(code);

export const isFloorCode = (code: number): boolean => floorByCode.has(code);
