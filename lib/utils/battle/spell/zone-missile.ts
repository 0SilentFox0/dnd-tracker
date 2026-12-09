import {
    cellKey,
    cellLine,
    closestCell,
    gridOf,
} from '@/lib/utils/battle/grid/geometry';
import { bothOnMap, cellsOf } from '@/lib/utils/battle/grid/occupancy';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, SpellZoneRuntime } from '@/types/battle-grid';

type ZonePick = (zone: SpellZoneRuntime) => boolean;

/** `entering`: a line is stopped only by a zone the shooter stands outside of; `crossing`: also by one the target stands outside of */
function lineBlockedByZones(
    map: BattleMapConfig | null | undefined,
    shooter: BattleParticipant,
    target: BattleParticipant,
    pick: ZonePick,
    mode: 'entering' | 'crossing'
): boolean {
    if (!map?.spellZones || !bothOnMap(map, shooter, target)) return false;

    const ids = new Set(
        Object.entries(map.spellZones)
            .filter(([, z]) => pick(z))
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

    const far = new Set(to.map(inZone));

    const start = closestCell(cellsOf(shooter, grid), to, grid);

    return cellLine(start, closestCell(to, [start], grid), grid).some((c) => {
        const zoneId = inZone(c);

        if (!zoneId) return false;

        return mode === 'entering'
            ? !own.has(zoneId)
            : !(own.has(zoneId) && far.has(zoneId));
    });
}

/** A shot is destroyed when its line passes into a shielded zone; a shooter already inside that zone is not stopped by it (p243) */
export function missileBlockedBy(
    map: BattleMapConfig | null | undefined,
    shooter: BattleParticipant,
    target: BattleParticipant,
    group: string | undefined
): boolean {
    if (!group) return false;

    return lineBlockedByZones(
        map,
        shooter,
        target,
        (z) => !!z.blocksMissiles?.groups.includes(group),
        'entering'
    );
}

/** A spell of a level the zone shuts out cannot reach a target on the other side of its boundary */
export function spellBlockedBy(
    map: BattleMapConfig | null | undefined,
    caster: BattleParticipant,
    target: BattleParticipant,
    level: number
): boolean {
    return lineBlockedByZones(
        map,
        caster,
        target,
        (z) =>
            !!z.blocksSpells &&
            (z.blocksSpells.maxLevel === undefined ||
                level <= z.blocksSpells.maxLevel),
        'crossing'
    );
}
