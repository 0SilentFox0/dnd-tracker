import { withoutKeys } from './scene-helpers';
import type { Point } from './types';

import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { unitOf } from '@/lib/utils/battle/grid/layout';
import type { GridPoint } from '@/types/battle/grid';
import type { MapArtLight, MapArtScene } from '@/types/maps/battle-map';

/** The first cell says whether the stroke blocks or frees, as with walls. `null` when the scene cannot hold them all. */
export function toggleBlocked(
    scene: MapArtScene,
    cells: GridPoint[],
    material: string | null
): MapArtScene | null {
    const { blocked } = scene;

    const keys = [...new Set(cells.map(cellKey))];

    if (keys[0] in blocked) return unblock(scene, keys);

    const added = keys.filter((key) => !(key in blocked));

    if (Object.keys(blocked).length + added.length > MAP_LIMITS.libraryMaxTerrainCells)
        return null;

    return {
        ...scene,
        blocked: {
            ...blocked,
            ...Object.fromEntries(added.map((key) => [key, material])),
        },
    };
}

export const unblock = (
    scene: MapArtScene,
    keys: readonly string[]
): MapArtScene =>
    keys.some((k) => k in scene.blocked)
        ? { ...scene, blocked: withoutKeys(scene.blocked, keys) }
        : scene;

/** `null` when the scene holds no more lights. */
export function newLight(scene: MapArtScene, at: Point): MapArtLight | null {
    if (scene.lights.length >= MAP_ART_LIMITS.lights) return null;

    return {
        id: crypto.randomUUID(),
        x: at.x,
        y: at.y,
        radius: unitOf(4),
        color: '#ffb347',
        intensity: 0.8,
    };
}
