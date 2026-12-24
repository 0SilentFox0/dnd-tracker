import { withoutKeys } from './scene-helpers';
import type { Point } from './types';

import { MAP_LIMITS } from '@/lib/constants/map-limits';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { unitOf } from '@/lib/utils/battle/grid/layout';
import type { GridPoint } from '@/types/battle-grid';
import type { MapArtLight, MapArtScene } from '@/types/battle-map';

const MAX_LIGHTS = 64;

/** `null` when the scene holds no more blocked cells. */
export function toggleBlocked(
    scene: MapArtScene,
    cell: GridPoint,
    material: string | null
): MapArtScene | null {
    const key = cellKey(cell);

    if (key in scene.blocked)
        return { ...scene, blocked: withoutKeys(scene.blocked, [key]) };

    if (Object.keys(scene.blocked).length >= MAP_LIMITS.maxTerrainCells)
        return null;

    return { ...scene, blocked: { ...scene.blocked, [key]: material } };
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
    if (scene.lights.length >= MAX_LIGHTS) return null;

    return {
        id: crypto.randomUUID(),
        x: at.x,
        y: at.y,
        radius: unitOf(4),
        color: '#ffb347',
        intensity: 0.8,
    };
}
