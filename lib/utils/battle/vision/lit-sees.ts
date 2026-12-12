import { canSee } from './can-see';
import { opaqueCells, visibleFrom, visibleFromWith } from './shadowcast';
import { type SightEnv, sightEnvOf } from './sight';

import { cellDistance, cellKey, gridOf, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { lightsOf } from '@/lib/utils/battle/look/lights';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

export const isDimmed = (
    map: Pick<BattleMapConfig, 'ambientLight'> | null | undefined
): boolean =>
    map?.ambientLight === 'dim' || map?.ambientLight === 'darkness';

const viewCache = new WeakMap<BattleMapConfig, Map<string, Set<string>>>();

const litCache = new WeakMap<BattleMapConfig, ReadonlySet<string>>();

function viewFrom(map: BattleMapConfig, from: GridPoint): Set<string> {
    let byPos = viewCache.get(map);

    if (!byPos) {
        byPos = new Map();
        viewCache.set(map, byPos);
    }

    const key = cellKey(from);

    let view = byPos.get(key);

    if (!view) {
        view = visibleFrom(map, from, Math.max(map.cols, map.rows));
        byPos.set(key, view);
    }

    return view;
}

/** Cells reached by any static lamp, walls and closed doors blocking. */
export function staticLitCells(map: BattleMapConfig): ReadonlySet<string> {
    const cached = litCache.get(map);

    if (cached) return cached;

    const grid = gridOf(map);

    const lit = new Set<string>();

    const opaque = opaqueCells(map, new Set());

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

/** Whether `viewer` sees `target` on a map with no mode; a missing position or a lit map never blocks. */
export function litSees(
    map: BattleMapConfig,
    viewer: BattleParticipant,
    target: BattleParticipant,
    env?: SightEnv
): boolean {
    const from = viewer.battleData.position;

    const at = target.battleData.position;

    if (!isDimmed(map) || !from || !at) return true;

    const lit = staticLitCells(map);

    return canSee(viewer, at, {
        ...(env ?? sightEnvOf(map, [viewer, target])),
        inView: (cell) => viewFrom(map, from).has(cellKey(cell)),
        staticLit: (cell) => lit.has(cellKey(cell)),
    });
}
