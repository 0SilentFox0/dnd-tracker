import { opaqueCellsOf, visibleFromWith } from './shadowcast';

import { cellDistance, gridOf, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { lightsOf } from '@/lib/utils/battle/look/lights';
import { activeModeWithConfig } from '@/lib/utils/battle/modes/registry';
import type { BattleMapConfig } from '@/types/battle-grid';

const litCache = new WeakMap<BattleMapConfig, ReadonlySet<string>>();

function lampCells(map: BattleMapConfig): ReadonlySet<string> {
    const cached = litCache.get(map);

    if (cached) return cached;

    const grid = gridOf(map);

    const lit = new Set<string>();

    const opaque = opaqueCellsOf(map);

    for (const l of lightsOf(map)) {
        const origin = { x: l.x, y: l.y };

        for (const key of visibleFromWith(map, origin, Math.ceil(l.radius), opaque)) {
            if (lit.has(key)) continue;

            if (cellDistance(origin, parseCellKey(key), grid) <= l.radius) lit.add(key);
        }
    }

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
