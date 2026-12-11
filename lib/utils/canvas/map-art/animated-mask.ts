import { cellPoints } from './paint-floors';

import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { UNIT } from '@/lib/utils/battle/grid/layout';
import { bakePixelSize } from '@/lib/utils/battle/map-art/bake-size';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import type { GridPoint } from '@/types/battle-grid';

export const FLOOR_MASK_PX = 16;

export function drawFloorMask(
    cells: readonly GridPoint[],
    map: MapDims
): HTMLCanvasElement | null {
    const size = bakePixelSize(map, FLOOR_MASK_PX);

    const canvas = document.createElement('canvas');

    canvas.width = size.width;
    canvas.height = size.height;

    const ctx = canvas.getContext('2d');

    if (!ctx) return null;

    const grid = gridOf(map);

    const k = FLOOR_MASK_PX / UNIT;

    ctx.fillStyle = '#fff';
    ctx.beginPath();

    for (const cell of cells) {
        cellPoints(grid, cell).forEach((v, i) => {
            if (i === 0) ctx.moveTo(v.x * k, v.y * k);
            else ctx.lineTo(v.x * k, v.y * k);
        });
        ctx.closePath();
    }

    ctx.fill();

    return canvas;
}
