import {
    hazardCells,
    replaceTerrain,
} from '@/lib/utils/battle/grid/obstacles/terrain';
import {
    controlledByDm,
    type DmIds,
} from '@/lib/utils/battle/participant/control/control-ownership';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, TerrainCell } from '@/types/battle/grid';

/** What the cell does to sight, light and movement: the client must see exactly as far as the server */
function shapeOf(cell: TerrainCell): TerrainCell | null {
    const {
        kind: _kind,
        origin: _origin,
        label: _label,
        untilRound: _until,
        damage: _damage,
        zoneId: _zone,
        segmentId: _segment,
        ...shape
    } = cell;

    return Object.keys(shape).length > 0 ? { kind: 'feature', ...shape } : null;
}

/** The map without the damaging cells outside `visible`; `keepZones` stay wherever they are */
export function withoutUnseenHazards(
    map: BattleMapConfig,
    visible: Pick<ReadonlySet<string>, 'has'>,
    keepZones?: ReadonlySet<string>
): BattleMapConfig {
    const unseen = [...hazardCells(map)].filter(
        (key) =>
            !visible.has(key) &&
            !keepZones?.has(map.terrain?.[key].zoneId ?? '')
    );

    if (unseen.length === 0) return map;

    const terrain = { ...map.terrain };

    for (const key of unseen) {
        const shape = shapeOf(terrain[key]);

        if (shape) terrain[key] = shape;
        else delete terrain[key];
    }

    return replaceTerrain(map, terrain);
}

/** The zones of the players' own spells: they move and sustain them from anywhere */
export function zonesOfPlayers(
    map: BattleMapConfig,
    participants: readonly BattleParticipant[],
    dmUserIds: DmIds
): ReadonlySet<string> {
    const heroes = new Set(
        participants
            .filter((p) => !controlledByDm(p, dmUserIds))
            .map((p) => p.basicInfo.id)
    );

    return new Set(
        Object.entries(map.spellZones ?? {})
            .filter(([, zone]) => heroes.has(zone.casterId))
            .map(([id]) => id)
    );
}

/** The hazards the players know of: the seen ones and the zones of their own spells */
export function hazardsForPlayers(
    map: BattleMapConfig,
    visible: Pick<ReadonlySet<string>, 'has'> | null,
    participants: readonly BattleParticipant[],
    dmUserIds: DmIds
): BattleMapConfig {
    return visible
        ? withoutUnseenHazards(
              map,
              visible,
              zonesOfPlayers(map, participants, dmUserIds)
          )
        : map;
}
