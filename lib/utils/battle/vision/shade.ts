import { lightAt, type LightEmitter } from './light';

import { cellKey } from '@/lib/utils/battle/grid/geometry';
import type { GridWindow } from '@/lib/utils/battle/grid/grid-window';
import type { BattleMapConfig } from '@/types/battle-grid';

export interface LightShade {
    dark: string[];
    dim: string[];
}

const NONE: LightShade = { dark: [], dim: [] };

type ShadeMap = Pick<
    BattleMapConfig,
    'cols' | 'rows' | 'terrain' | 'gridType' | 'ambientLight'
>;

/** Cells whose effective light is darkness or dim; scans cells only when ambient light is not bright. */
export function lightShade(
    map: ShadeMap,
    emitters: readonly LightEmitter[],
    window: GridWindow | null,
    cellFeet: number
): LightShade {
    const ambient = map.ambientLight ?? 'bright';

    const out: LightShade = { dark: [], dim: [] };

    if (ambient === 'bright') {
        for (const [key, cell] of Object.entries(map.terrain ?? {}))
            if (cell.light === 'darkness') out.dark.push(key);

        return out.dark.length > 0 ? out : NONE;
    }

    const x0 = Math.max(0, window?.x ?? 0);

    const y0 = Math.max(0, window?.y ?? 0);

    const x1 = Math.min(map.cols, window ? window.x + window.cols : map.cols);

    const y1 = Math.min(map.rows, window ? window.y + window.rows : map.rows);

    for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
            const key = cellKey({ x, y });

            const { level } = lightAt(map, emitters, key, cellFeet);

            if (level === 'darkness') out.dark.push(key);
            else if (level === 'dim') out.dim.push(key);
        }

    return out;
}
