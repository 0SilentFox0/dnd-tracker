import { canSee } from './can-see';
import { visibleFrom } from './shadowcast';
import { sightEnvOf } from './sight';

import { cellDistance, cellKey, gridOf } from '@/lib/utils/battle/grid/geometry';
import { lightsOf } from '@/lib/utils/battle/look/lights';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

type MapArg = BattleMapConfig | null | undefined;

export const isDimmed = (map: MapArg): boolean =>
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

    for (const l of lightsOf(map)) {
        const origin = { x: l.x, y: l.y };

        for (const key of visibleFrom(map, origin, Math.ceil(l.radius))) {
            if (lit.has(key)) continue;

            const [x, y] = key.split(':').map(Number);

            if (cellDistance(origin, { x, y }, grid) <= l.radius) lit.add(key);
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
    participants?: BattleParticipant[]
): boolean {
    const from = viewer.battleData.position;

    const at = target.battleData.position;

    if (!isDimmed(map) || !from || !at) return true;

    const lit = staticLitCells(map);

    return canSee(viewer, at, {
        ...sightEnvOf(map, participants ?? [viewer, target]),
        inView: (cell) => viewFrom(map, from).has(cellKey(cell)),
        staticLit: (cell) => lit.has(cellKey(cell)),
    });
}
