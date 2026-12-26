import { visibleFrom } from './shadowcast';

import { cellDistance, gridOf, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { lightsOf } from '@/lib/utils/battle/look/lights';
import { activeModeWithConfig } from '@/lib/utils/battle/modes/registry';
import type { BattleMapConfig, MapLight } from '@/types/battle/grid';

const litCache = new WeakMap<BattleMapConfig, ReadonlySet<string>>();

/** The cells one lamp reaches, walls and closed doors blocking */
export function cellsLitBy(map: BattleMapConfig, lamp: MapLight): string[] {
    const grid = gridOf(map);

    const origin = { x: lamp.x, y: lamp.y };

    return [...visibleFrom(map, origin, Math.ceil(lamp.radius))].filter(
        (key) => cellDistance(origin, parseCellKey(key), grid) <= lamp.radius
    );
}

function lampCells(map: BattleMapConfig): ReadonlySet<string> {
    const cached = litCache.get(map);

    if (cached) return cached;

    const lit = new Set(
        lightsOf(map).flatMap((lamp) => cellsLitBy(map, lamp))
    );

    litCache.set(map, lit);

    return lit;
}

/** Cells reached by any static lamp, walls and closed doors blocking; a mode that lights its own way answers itself. */
export function staticLitCells(map: BattleMapConfig): ReadonlySet<string> {
    const active = activeModeWithConfig(map);

    return (
        active?.mode.engine.litCells?.({
            config: active.config,
            map: active.map,
        }) ?? lampCells(map)
    );
}
