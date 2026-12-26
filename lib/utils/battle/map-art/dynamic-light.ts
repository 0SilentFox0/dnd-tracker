import { LOOK_LIMITS } from '@/lib/constants/battle';
import type { LightLevel } from '@/lib/constants/battle/light';
import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { cellAtUnitPoint, cellCenter, gridMetrics } from '@/lib/utils/battle/grid/layout';
import { clamp } from '@/lib/utils/common/clamp';
import type { BattleMapConfig, MapLight } from '@/types/battle/grid';
import type { MapArtLight } from '@/types/maps/battle-map';

export const ART_AMBIENT_THRESHOLDS = { darkness: 0.66, dim: 0.15 } as const;

export function ambientLevelOf(darkness: number): Extract<LightLevel, 'dim' | 'darkness'> | undefined {
    if (darkness > ART_AMBIENT_THRESHOLDS.darkness) return 'darkness';

    if (darkness > ART_AMBIENT_THRESHOLDS.dim) return 'dim';

    return undefined;
}

const LEVEL_DARKNESS: Record<LightLevel, number> = { bright: 0, dim: 0.4, darkness: 0.8 };

/** A darkness that `ambientLevelOf` reads back as the level. */
export const darknessOf = (level: LightLevel | undefined): number => LEVEL_DARKNESS[level ?? 'bright'];

const MAX_CELL = MAP_LIMITS.tileMaxSide - 1;

type LightsMap = Pick<BattleMapConfig, 'cols' | 'rows' | 'gridType' | 'lights' | 'look'>;

const lampsOf = (map: Pick<LightsMap, 'lights' | 'look'> | undefined): readonly MapLight[] =>
    map?.lights ?? map?.look?.lights ?? [];

/** The lamps of a map as art lamps, in the centres of their cells. */
export function mapLightsToArtLights(map: Pick<LightsMap, 'gridType' | 'lights' | 'look'>): MapArtLight[] {
    const grid = map.gridType ?? 'square';

    const { rowStep } = gridMetrics(grid);

    return lampsOf(map).map(({ x, y, radius, color, intensity }, i) => ({
        id: `map-${i}`,
        ...cellCenter({ x, y }, grid),
        radius: radius * rowStep,
        color,
        intensity,
    }));
}

/**
 * Art lamps are in scene units; map lights are cells. Lamps outside the map are dropped.
 * Art has no flicker: a lamp that stays in its cell keeps the one the map had there.
 */
export function artLightsToMapLights(lights: MapArtLight[], map?: LightsMap): MapLight[] {
    const grid = map?.gridType ?? 'square';

    const flicker = new Map(lampsOf(map).map((l) => [cellKey(l), l.flicker]));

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
            radius: clamp(radius / rowStep, 1, LOOK_LIMITS.lightRadius),
            color,
            intensity,
            flicker: flicker.get(cellKey(cell)) ?? 0,
        });
    }

    return out.slice(0, LOOK_LIMITS.lookLights);
}
