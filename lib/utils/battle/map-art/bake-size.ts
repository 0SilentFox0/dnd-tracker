import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { mapSize, UNIT } from '@/lib/utils/battle/grid/layout';
import { stepRatio } from '@/lib/utils/battle/grid/map/background';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import { clamp } from '@/lib/utils/common/clamp';
import type { BattleMapConfig } from '@/types/battle/grid';

export const BAKE = {
    maxSidePx: 8192,
    maxCellPx: 140,
    minCellPx: 32,
    maxBytes: 8 * 1024 * 1024,
    quality: 0.85,
    attempts: 3,
} as const;

export function bakeCellPx(map: MapDims): number {
    const size = mapSize(map, gridOf(map));

    const side = Math.max(size.width, size.height) / UNIT;

    return clamp(
        Math.floor(BAKE.maxSidePx / side),
        BAKE.minCellPx,
        BAKE.maxCellPx
    );
}

export function bakePixelSize(
    map: MapDims,
    cellPx: number
): { width: number; height: number } {
    const size = mapSize(map, gridOf(map));

    return {
        width: Math.ceil((size.width / UNIT) * cellPx),
        height: Math.ceil((size.height / UNIT) * cellPx),
    };
}

export function nextBakeCellPx(cellPx: number, bytes: number): number {
    return Math.max(
        BAKE.minCellPx,
        Math.floor(cellPx * Math.sqrt(BAKE.maxBytes / bytes) * 0.95)
    );
}

export function bakedBackgroundSpan(map: MapDims): {
    backgroundCols: number;
    backgroundRows: number;
} {
    const grid = gridOf(map);

    const { kx, ky } = stepRatio(grid);

    const size = mapSize(map, grid);

    return {
        backgroundCols: size.width / (UNIT * kx),
        backgroundRows: size.height / (UNIT * ky),
    };
}

type PlacedPicture = MapDims &
    Pick<BattleMapConfig, 'backgroundCols' | 'backgroundRows' | 'gridOffset'>;

const near = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) < 1e-6;

/** Whether the picture lies exactly over the grid, as a picture baked for this size and kind of grid does. */
export function coversMap(map: PlacedPicture): boolean {
    const span = bakedBackgroundSpan(map);

    return (
        !map.gridOffset?.x &&
        !map.gridOffset?.y &&
        near(map.backgroundCols, span.backgroundCols) &&
        near(map.backgroundRows, span.backgroundRows)
    );
}

export const showsBaked = (map: PlacedPicture & Pick<BattleMapConfig, 'artBaked'>): boolean =>
    !!map.artBaked && coversMap(map);
