import { BATTLE_MATERIALS } from '@/lib/constants/terrain/materials/battle';
import { CORE_MATERIALS } from '@/lib/constants/terrain/materials/core';
import { LOCATION_MATERIALS } from '@/lib/constants/terrain/materials/location';
import { WORLD_MATERIALS } from '@/lib/constants/terrain/materials/world';
import type { TerrainMaterial } from '@/lib/constants/terrain/types';
import type { MaterialId, TerrainMode } from '@/types/terrain';

export {
    STAMP_BLOCKING,
    STAMP_CATALOG,
    type StampImage,
    stampImage,
    stampVariants,
} from '@/lib/constants/terrain/stamps';
export type {
    MaterialLook,
    StampCategory,
    TerrainMaterial,
} from '@/lib/constants/terrain/types';

export function mergeMaterialSets(
    ...sets: readonly (readonly TerrainMaterial[])[]
): Readonly<Record<MaterialId, TerrainMaterial>> {
    const out: Record<MaterialId, TerrainMaterial> = {};

    for (const material of sets.flat()) {
        if (out[material.id]) {
            throw new Error(`Duplicate terrain material id: ${material.id}`);
        }

        out[material.id] = material;
    }

    return out;
}

export const TERRAIN_MATERIALS: Readonly<Record<MaterialId, TerrainMaterial>> =
    mergeMaterialSets(CORE_MATERIALS, WORLD_MATERIALS, BATTLE_MATERIALS, LOCATION_MATERIALS);

/** Paintable materials of a mode; roof-only materials are excluded unless `includeRoofs`. */
export function materialsFor(
    mode: TerrainMode,
    { includeRoofs = false }: { includeRoofs?: boolean } = {}
): TerrainMaterial[] {
    return Object.values(TERRAIN_MATERIALS).filter(
        (m) => m.modes.includes(mode) && (includeRoofs || !m.roofOnly)
    );
}

export function getMaterial(id: MaterialId): TerrainMaterial {
    const material = TERRAIN_MATERIALS[id];

    if (!material) throw new Error(`Unknown terrain material: ${id}`);

    return material;
}

export type AnimKind = 'water' | 'lava';

/** Animated materials fall in two groups that differ in texture and pulse; the bake stores one channel per group. */
export const animKindOf = (material: TerrainMaterial): AnimKind | null =>
    material.anim ? (material.animKind ?? (material.anim.pulse > 0 ? 'lava' : 'water')) : null;
