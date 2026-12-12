import { MAZE_LIMITS } from '@/lib/constants/battle';
import type { LightLevel } from '@/lib/constants/battle-light';
import { cellAtUnitPoint, gridMetrics } from '@/lib/utils/battle/grid/layout';
import { clamp } from '@/lib/utils/common/clamp';
import type { BattleMapConfig, MapLight } from '@/types/battle-grid';
import type { MapArtLight } from '@/types/battle-map';

export const ART_AMBIENT_THRESHOLDS = { darkness: 0.66, dim: 0.15 } as const;

export function ambientLevelOf(darkness: number): Extract<LightLevel, 'dim' | 'darkness'> | undefined {
    if (darkness > ART_AMBIENT_THRESHOLDS.darkness) return 'darkness';

    if (darkness > ART_AMBIENT_THRESHOLDS.dim) return 'dim';

    return undefined;
}

const MAX_CELL = 59;

/** Art lamps are in scene units; map lights are cells. Lamps outside the grid or the schema limits are dropped. */
export function artLightsToMapLights(
    lights: MapArtLight[],
    map?: Pick<BattleMapConfig, 'cols' | 'rows' | 'gridType'>
): MapLight[] {
    const grid = map?.gridType ?? 'square';

    const { rowStep } = gridMetrics(grid);

    const out: MapLight[] = [];

    for (const { x, y, radius, color, intensity } of lights) {
        const cell = cellAtUnitPoint({ x, y }, grid);

        const inside =
            cell.x >= 0 &&
            cell.y >= 0 &&
            cell.x <= MAX_CELL &&
            cell.y <= MAX_CELL &&
            (!map || (cell.x < map.cols && cell.y < map.rows));

        if (!inside) continue;

        out.push({
            x: cell.x,
            y: cell.y,
            radius: clamp(radius / rowStep, 1, MAZE_LIMITS.lightRadius),
            color,
            intensity,
            flicker: 0,
        });
    }

    return out.slice(0, MAZE_LIMITS.lookLights);
}
