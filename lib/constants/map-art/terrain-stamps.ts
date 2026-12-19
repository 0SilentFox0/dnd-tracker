import type { StampDef, StampLayer } from './stamp-types';

import { STAMP_BLOCKING } from '@/lib/constants/terrain/stamp-blocking';
import { STAMP_DATA } from '@/lib/constants/terrain/stamps-data';
import { clamp } from '@/lib/utils/common/clamp';

export const TERRAIN_STAMP_PREFIX = 'terrain:';

const WORLD_PREFIX = 'wm-';

/** Longest side in cells for sprites that are not small props (props derive it from baseScale). */
const CELLS: Readonly<Record<string, number>> = {
    castle: 5,
    city: 7,
    town: 5,
    village: 4,
    tower: 2,
    mountain: 5,
    'mountain-snow': 5,
    'mountain-range': 7,
    volcano: 6,
    hill: 4,
    cliff: 3,
    dune: 3,
    crater: 2,
    'farm-field': 3,
    lighthouse: 2,
    ship: 4,
    'ship-wreck': 3,
    dock: 3,
    bridge: 3,
    reef: 3,
    'sea-rocks': 2,
    'sea-monster': 4,
    ruins: 4,
    tree: 2,
    pine: 2,
    'pine-snow': 2,
    palm: 2,
    'jungle-tree': 2,
    'swamp-tree': 2,
    'tree-dead': 2,
    'tree-top': 2,
    'standing-stone': 1,
    'st-windmill': 2,
    'st-watermill': 2,
    'st-forge': 2,
    'st-ship': 3,
    'st-sailboat': 2,
    'st-boat': 2,
    'st-stall': 2,
    camp: 2,
    'wm-castle': 6,
    'wm-castle-dwarf': 6,
    'wm-castle-elf': 6,
    'wm-castle-necro': 6,
    'wm-palace-east': 6,
    'wm-camp-orc': 5,
    'wm-city': 8,
    'wm-town': 6,
    'wm-port': 7,
    'wm-village': 4,
    'wm-tower': 4,
    'wm-temple': 5,
    'wm-ruins': 5,
    'wm-hill': 6,
    'wm-mountain': 7,
    'wm-mountain-snow': 7,
    'wm-mountain-desert': 7,
    'wm-mountain-range': 8,
    'wm-volcano': 8,
    'wm-forest-clump': 5,
    'wm-forest-clump-conifer': 5,
    'wm-swamp-reeds': 4,
};

const WORLD_DEFAULT_CELLS = 4;

const BASE_SCALE_TO_CELLS = 2.5;

export const WATER_TERRAIN_CATEGORIES: ReadonlySet<string> = new Set([
    'reef',
    'sea-rocks',
    'sea-monster',
    'ship',
    'ship-wreck',
    'dock',
    'st-boat',
    'st-sailboat',
    'st-ship',
    'wm-port',
    'wm-swamp-reeds',
]);

const DECALS: ReadonlySet<string> = new Set(['crater', 'farm-field', 'dune', 'reef']);

const CANOPY = /(^|-)(tree|pine|palm|bush-top|forest-clump)(-|$)/;

/** Categories not offered in battle. */
const EXCLUDED: ReadonlySet<string> = new Set(['wm-compass']);

export function battleCells(category: string, baseScale: number): number {
    const fixed = CELLS[category];

    if (fixed) return fixed;

    if (category.startsWith(WORLD_PREFIX)) return WORLD_DEFAULT_CELLS;

    return clamp(Math.round(baseScale * BASE_SCALE_TO_CELLS), 1, 3);
}

/** `NN` is the sprite's file number, so ids stay valid when the catalog drops or adds variants. */
export function terrainStampId(category: string, fileNumber: string): string {
    return `${TERRAIN_STAMP_PREFIX}${category}/${fileNumber}`;
}

const fileNumber = (file: string): string => file.slice(file.lastIndexOf('/') + 1).replace(/\.webp$/, '');

export function parseTerrainStampId(id: string): { category: string; variant: string } | null {
    if (!id.startsWith(TERRAIN_STAMP_PREFIX)) return null;

    const [category, variant, ...rest] = id.slice(TERRAIN_STAMP_PREFIX.length).split('/');

    return category && variant && rest.length === 0 ? { category, variant } : null;
}

const layerOf = (category: string): StampLayer =>
    DECALS.has(category) ? 'decal' : CANOPY.test(category) ? 'canopy' : 'object';

function buildDef(category: string, variantIndex: number, file: string, baseScale: number): StampDef {
    const cells = battleCells(category, baseScale);

    const layer = layerOf(category);

    const blocking = STAMP_BLOCKING[category];

    const solid = Math.max(1, Math.round(cells * 0.6));

    return {
        id: terrainStampId(category, fileNumber(file)),
        biome: category.startsWith(WORLD_PREFIX) ? 'decor' : 'terrain',
        category,
        nameKey: `mapStamps.category.${category}`,
        file,
        cols: cells,
        rows: cells,
        layer,
        shadow: layer === 'decal' ? 'none' : 'soft',
        ...(blocking && { blocks: { shape: 'ellipse' as const, w: solid, h: solid } }),
        ...(blocking?.sight && { sight: true as const }),
        priority: 1,
        contain: true,
        ...(WATER_TERRAIN_CATEGORIES.has(category) && { water: true as const }),
        variant: variantIndex,
    };
}

export const TERRAIN_STAMPS: readonly StampDef[] = Object.entries(STAMP_DATA.color)
    .filter(([category]) => !EXCLUDED.has(category))
    .flatMap(([category, { variants, baseScale }]) =>
        variants.map((file, i) => buildDef(category, i, file, baseScale))
    );

const BY_ID: ReadonlyMap<string, StampDef> = new Map(TERRAIN_STAMPS.map((d) => [d.id, d]));

export const terrainStampDef = (id: string): StampDef | undefined => BY_ID.get(id);
