import { type FloorMaterial, floorMaterial } from '@/lib/constants/map-art/materials';
import { decodeFloors } from '@/lib/utils/battle/map-art/floors';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import { CHUNK_SIDE, parseChunkKey } from '@/lib/utils/battle/map-storage/chunk-key';
import type { GridPoint } from '@/types/battle/grid';
import type { MapArtScene } from '@/types/maps/battle-map';

/** How the terrain painter lays a texture on the ground. */
export interface FloorPaint {
    /** The colour over the texture and its share, 0..1. */
    color: readonly [r: number, g: number, b: number];
    wash: number;
    /** Repeats of the texture per cell. */
    repeat: number;
    /** Strength of the small waves over it, 0 = none. */
    ripple: number;
}

export interface AnimatedFloorGroup {
    code: number;
    material: FloorMaterial;
    cells: GridPoint[];
    /** terrain bakes: a layer of the mask PNG (`terrainAnimUrl`) replaces the cell mask */
    maskUrl?: string;
    paint?: FloorPaint;
}

export type FloorAnimationMode = 'live' | 'still' | 'static';

export function animatedFloorGroups(
    scene: MapArtScene,
    map: MapDims
): AnimatedFloorGroup[] {
    const groups = new Map<number, AnimatedFloorGroup>();

    for (const [key, chunk] of Object.entries(decodeFloors(scene.floors))) {
        const c = parseChunkKey(key);

        if (!c) continue;

        chunk.forEach((code, i) => {
            if (!code) return;

            const x = c.cx * CHUNK_SIDE + (i % CHUNK_SIDE);

            const y = c.cy * CHUNK_SIDE + Math.floor(i / CHUNK_SIDE);

            if (x >= map.cols || y >= map.rows) return;

            const material = floorMaterial(code);

            if (!material?.animation) return;

            const group = groups.get(code) ?? { code, material, cells: [] };

            group.cells.push({ x, y });
            groups.set(code, group);
        });
    }

    return [...groups.values()];
}

export function floorAnimationMode(
    quality: 'live' | 'still' | 'flat',
    hasGroups: boolean
): FloorAnimationMode {
    if (!hasGroups || quality === 'flat') return 'static';

    return quality === 'still' ? 'still' : 'live';
}
