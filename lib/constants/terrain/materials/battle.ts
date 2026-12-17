import {
    FLOOR_MATERIALS,
    type FloorMaterial,
    type MaterialAnimation,
} from '@/lib/constants/map-art/materials';
import type { MaterialLook, TerrainMaterial } from '@/lib/constants/terrain/types';
import type { MaterialId } from '@/types/terrain';

type Flags = NonNullable<TerrainMaterial['battle']>;

const MODES: TerrainMaterial['modes'] = ['battle'];

const DEFAULT_COLOR: MaterialLook['palette'] = ['#7a7a76', '#9a9a95', '#555552'];

const DEFAULT_INK: MaterialLook['palette'] = ['#d0c8b4', '#b6ae98', '#6e6858'];

const lava: MaterialAnimation = { speed: 0.03, pulse: 0.12 };

const FLOOR_FAMILY = /-\d+$/;

const byKey = (key: string): FloorMaterial => {
    const floor = FLOOR_MATERIALS.find((f) => f.key === key);

    if (!floor) throw new Error(`Unknown floor key ${key}`);

    return floor;
};

function make(
    id: MaterialId,
    textureKey: string,
    extra: { anim?: MaterialAnimation; animKind?: TerrainMaterial['animKind']; battle?: Flags; edge?: MaterialLook['edge'] } = {}
): TerrainMaterial {
    const { texture } = byKey(textureKey);

    const edge = extra.edge ?? 'soft';

    return {
        id,
        modes: MODES,
        look: {
            color: { texture, palette: DEFAULT_COLOR, edge },
            ink: { texture, palette: DEFAULT_INK, edge },
        },
        ...(extra.anim && { anim: extra.anim }),
        ...(extra.animKind && { animKind: extra.animKind }),
        ...(extra.battle && { battle: extra.battle }),
    };
}

const SPECIAL: readonly TerrainMaterial[] = [
    make('shallow-water', 'water-shallow-1', {
        anim: { speed: 0.02, pulse: 0 },
        battle: { difficult: true },
        edge: 'coast',
    }),
    make('mud', 'mud-1', { battle: { difficult: true } }),
    make('snow-deep', 'snow-2', { battle: { difficult: true } }),
    make('rubble', 'rubble-1', { battle: { difficult: true }, edge: 'rock' }),
    make('undergrowth', 'jungle-floor-1', { battle: { difficult: true } }),
    make('tall-grass', 'tall-grass-1', { battle: { obscured: true } }),
    make('lava', 'lava-1', {
        anim: lava,
        animKind: 'lava',
        battle: { damage: { dice: '2d10', type: 'fire' } },
        edge: 'rock',
    }),
    make('chasm', 'dungeon-dark-stone-3', { battle: { blocks: true }, edge: 'rock' }),
    make('obstacle', 'cracked-flagstone-1', { battle: { blocks: true }, edge: 'rock' }),
    make('pillar-rock', 'wall-rock030', {
        battle: { blocks: true, blocksSight: true },
        edge: 'rock',
    }),
    make('thick-fog', 'ash-field-1', { battle: { obscured: true, blocksSight: true } }),
];

const FAMILY_TARGET: Readonly<Record<string, MaterialId>> = {
    'stone-floor': 'stone',
    grass: 'grass',
    dirt: 'dirt',
    'water-deep': 'deep-water',
    'water-shallow': 'shallow-water',
    'water-murky': 'water',
    'sewer-water': 'water',
    'sea-floor': 'deep-water',
    lava: 'lava',
    'floor-lava004': 'lava',
    mud: 'mud',
    rubble: 'rubble',
    'tall-grass': 'tall-grass',
    'jungle-floor': 'undergrowth',
    snow: 'snow',
};

const familyOf = (key: string): string => key.replace(FLOOR_FAMILY, '');

const isWallFill = (f: FloorMaterial): boolean =>
    f.key.startsWith('wall-') || f.key === 'stone-wall-fill';

const targetOf = (f: FloorMaterial): MaterialId =>
    isWallFill(f) ? 'stone' : (FAMILY_TARGET[familyOf(f.key)] ?? familyOf(f.key));

const reserved = new Set<MaterialId>(SPECIAL.map((m) => m.id));

const reservedCore = new Set<MaterialId>(['grass', 'dirt', 'stone', 'water', 'deep-water']);

/** Defined once in world.ts with modes ['world', 'battle']; legacy floors still map to these ids. */
const sharedWithWorld = new Set<MaterialId>(['forest-floor', 'snow', 'swamp', 'tundra']);

const seen = new Set<MaterialId>();

const FAMILIES: TerrainMaterial[] = [];

for (const f of FLOOR_MATERIALS) {
    const id = targetOf(f);

    if (isWallFill(f) || seen.has(id) || reserved.has(id) || reservedCore.has(id) || sharedWithWorld.has(id))
        continue;

    seen.add(id);

    FAMILIES.push(make(id, f.key, { anim: f.animation }));
}

export const BATTLE_MATERIALS: readonly TerrainMaterial[] = [...SPECIAL, ...FAMILIES];

export const LEGACY_FLOOR_TO_MATERIAL: Readonly<Record<string, MaterialId>> =
    Object.fromEntries(FLOOR_MATERIALS.map((f) => [String(f.code), targetOf(f)]));
