import { feetToCells } from '@/lib/utils/battle/grid/areas/template';
import { cellKey, gridOf, inBounds } from '@/lib/utils/battle/grid/geometry';
import type { GridWindow } from '@/lib/utils/battle/grid/grid-window';
import { hexDisk } from '@/lib/utils/battle/grid/hex';
import { cellsOf, footprintSizeOf } from '@/lib/utils/battle/grid/occupancy';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridKind, GridPoint } from '@/types/battle/grid';

export function centreCell(p: BattleParticipant, grid: GridKind): GridPoint {
    const [anchor] = cellsOf(p, grid);

    const offset = Math.floor((footprintSizeOf(p, grid) - 1) / 2);

    return { x: anchor.x + offset, y: anchor.y + offset };
}

export function rangeWindow(
    map: BattleMapConfig,
    origin: GridPoint[],
    rangeFeet: number,
    rules: Ruleset
): GridWindow {
    if (!origin.length) return { x: 0, y: 0, cols: 0, rows: 0 };

    const r = feetToCells(rangeFeet, rules);

    if (gridOf(map) === 'hex') {
        const cells = origin
            .flatMap((o) => hexDisk(o, r))
            .filter((c) => inBounds(map, c));

        if (!cells.length) return { x: 0, y: 0, cols: 0, rows: 0 };

        const x0 = Math.min(...cells.map((c) => c.x));

        const y0 = Math.min(...cells.map((c) => c.y));

        return {
            x: x0,
            y: y0,
            cols: Math.max(...cells.map((c) => c.x)) - x0 + 1,
            rows: Math.max(...cells.map((c) => c.y)) - y0 + 1,
            cells: [...new Set(cells.map(cellKey))],
        };
    }

    const xs = origin.map((c) => c.x);

    const ys = origin.map((c) => c.y);

    const x0 = Math.max(0, Math.min(...xs) - r);

    const y0 = Math.max(0, Math.min(...ys) - r);

    const x1 = Math.min(map.cols - 1, Math.max(...xs) + r);

    const y1 = Math.min(map.rows - 1, Math.max(...ys) + r);

    return {
        x: x0,
        y: y0,
        cols: Math.max(0, x1 - x0 + 1),
        rows: Math.max(0, y1 - y0 + 1),
    };
}
