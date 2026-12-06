import {
    cellKey,
    cellLine,
    closestCell,
    gridOf,
} from '@/lib/utils/battle/grid/geometry';
import { bothOnMap, cellsOf } from '@/lib/utils/battle/grid/occupancy';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

/** A shot is destroyed when its line passes into a shielded zone; a shooter already inside that zone is not stopped by it (p243) */
export function missileBlockedBy(
    map: BattleMapConfig | null | undefined,
    shooter: BattleParticipant,
    target: BattleParticipant,
    group: string | undefined
): boolean {
    if (!group || !map?.spellZones || !bothOnMap(map, shooter, target))
        return false;

    const ids = new Set(
        Object.entries(map.spellZones)
            .filter(([, z]) => z.blocksMissiles?.groups.includes(group))
            .map(([id]) => id)
    );

    if (ids.size === 0) return false;

    const grid = gridOf(map);

    const inZone = (c: { x: number; y: number }) => {
        const zoneId = map.terrain?.[cellKey(c)]?.zoneId;

        return zoneId && ids.has(zoneId) ? zoneId : undefined;
    };

    const own = new Set(cellsOf(shooter, grid).map(inZone));

    const to = cellsOf(target, grid);

    const start = closestCell(cellsOf(shooter, grid), to, grid);

    return cellLine(start, closestCell(to, [start], grid), grid).some((c) => {
        const zoneId = inZone(c);

        return !!zoneId && !own.has(zoneId);
    });
}
