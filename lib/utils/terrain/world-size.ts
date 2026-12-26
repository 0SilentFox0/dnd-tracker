import { WORLD_MAP_MAX_EDGE_PX } from '@/lib/constants/campaign/world';

export const WORLD_MASK_LONG_EDGE = 1024;

export const DEFAULT_NEW_WORLD_ASPECT = { w: 3, h: 2 };

function fit(width: number, height: number, longEdge: number) {
    const k = longEdge / Math.max(width, height, 1);

    return { w: Math.max(1, Math.round(width * k)), h: Math.max(1, Math.round(height * k)) };
}

/** Editor scene size of a world map: same aspect, longest edge at the bake maximum. */
export const worldSceneSize = (width: number, height: number) =>
    fit(width, height, WORLD_MAP_MAX_EDGE_PX);

/** Mask resolution for a world scene or map of this aspect: longest edge 1024. */
export const worldMaskSize = (width: number, height: number) =>
    fit(width, height, WORLD_MASK_LONG_EDGE);
