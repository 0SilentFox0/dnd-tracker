import { cellDistance } from '@/lib/utils/battle/grid/geometry';
import type { GridKind, GridPoint } from '@/types/battle/grid';

export function ringCells(
    centre: GridPoint,
    radiusCells: number,
    grid: GridKind = 'square'
): GridPoint[] {
    const r = Math.max(0, Math.floor(radiusCells));

    if (r === 0) return [centre];

    const span = grid === 'hex' ? r * 2 : r;

    const out: GridPoint[] = [];

    for (let dy = -span; dy <= span; dy++)
        for (let dx = -span; dx <= span; dx++) {
            const c = { x: centre.x + dx, y: centre.y + dy };

            if (cellDistance(centre, c, grid) === r) out.push(c);
        }

    return out;
}
