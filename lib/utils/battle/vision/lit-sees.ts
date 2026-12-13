import { canSee } from './can-see';
import { opaqueCells, sightLineClear, visibleFromWith } from './shadowcast';
import { type SightEnv, sightEnvOf } from './sight';

import { cellDistance, cellKey, gridOf, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import { lightsOf } from '@/lib/utils/battle/look/lights';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

export const isDimmed = (
    map: Pick<BattleMapConfig, 'ambientLight'> | null | undefined
): boolean =>
    map?.ambientLight === 'dim' || map?.ambientLight === 'darkness';

const opaqueCache = new WeakMap<BattleMapConfig, ReadonlySet<string>>();

const litCache = new WeakMap<BattleMapConfig, ReadonlySet<string>>();

function opaqueOf(map: BattleMapConfig): ReadonlySet<string> {
    let opaque = opaqueCache.get(map);

    if (!opaque) {
        opaque = opaqueCells(map, new Set());
        opaqueCache.set(map, opaque);
    }

    return opaque;
}

/** Cells reached by any static lamp, walls and closed doors blocking. */
export function staticLitCells(map: BattleMapConfig): ReadonlySet<string> {
    const cached = litCache.get(map);

    if (cached) return cached;

    const grid = gridOf(map);

    const lit = new Set<string>();

    const opaque = opaqueOf(map);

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

/** Whether `viewer` sees `target` (any footprint cell) on a map with no mode; a missing position or a lit map never blocks. */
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

    const scene = {
        ...(env ?? sightEnvOf(map, [viewer, target])),
        inView: (cell: GridPoint) =>
            sightLineClear(map, from, cell, opaqueOf(map)),
        staticLit: (cell: GridPoint) => lit.has(cellKey(cell)),
    };

    return cellsOf(target, gridOf(map)).some((cell) =>
        canSee(viewer, cell, scene)
    );
}
