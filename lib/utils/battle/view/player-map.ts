import { projectFields } from './field-rules';
import { MAP_FIELDS } from './player-fields';

import { hazardsForPlayers } from '@/lib/utils/battle/fog/unseen-hazards';
import { baseDoorsOf } from '@/lib/utils/battle/map-storage/effective-map';
import { MODE_MAP_KEYS } from '@/lib/utils/battle/modes/client';
import { modeMapForPlayer } from '@/lib/utils/battle/modes/engine';
import type { DmIds } from '@/lib/utils/battle/participant/control-ownership';
import {
    withoutDmSensors,
    withoutHiddenZones,
} from '@/lib/utils/battle/spell/hidden-zones';
import { playerIdsOf } from '@/lib/utils/battle/vision/lookers';
import { pickKeys } from '@/lib/utils/common/pick-keys';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    BattleMapState,
    DoorState,
    MapStateDelta,
} from '@/types/battle-grid';

export interface MapViewer {
    /** Cells the party sees; null when there is no fog */
    visible: ReadonlySet<string> | null;
    participants: BattleParticipant[];
    dmUserIds: DmIds;
    /** Whose copy it is; null for the channel of all players, which carries nothing personal */
    userId: string | null;
}

/** The map without what the viewer may not know. A delta compares two of these, so a secret needs no rule of its own there. */
export function mapForPlayer(
    map: BattleMapConfig,
    { visible, participants, dmUserIds, userId }: MapViewer
): BattleMapConfig {
    const viewer = { userId, isDM: false, dmUserIds };

    const known = withoutDmSensors(
        withoutHiddenZones(
            hazardsForPlayers(map, visible, participants, dmUserIds),
            viewer,
            participants
        ),
        viewer,
        participants
    );

    return modeMapForPlayer(
        known,
        participants,
        playerIdsOf(participants, dmUserIds)
    );
}

export function playerMap(
    map: BattleMapConfig,
    viewer: MapViewer
): BattleMapConfig {
    const known = mapForPlayer(map, viewer);

    const { terrain, spellZones, sensors, wallSegments } = known;

    return projectFields(map, MAP_FIELDS, {
        terrain,
        spellZones,
        sensors,
        wallSegments,
        doors: withoutLocks(map.doors),
        ...pickKeys(known, MODE_MAP_KEYS),
    });
}

type Doors = Record<string, DoorState>;

function withoutLocks(doors: Doors | undefined): Doors | undefined {
    if (!doors || !Object.values(doors).some((d) => d.locked)) return doors;

    return Object.fromEntries(
        Object.entries(doors).map(([edge, { open }]) => [edge, { open }])
    );
}

/** What was done to the doors as a player sees it: a door that only got a lock is not among them */
export function playerDoorState(
    map: BattleMapConfig | null | undefined,
    state: BattleMapState['doors'] | undefined
): Doors {
    const base = baseDoorsOf(map?.doors);

    const moved = Object.entries(state ?? {}).filter(
        ([edge, door]) => door.open !== base?.[edge]?.open
    );

    return withoutLocks(Object.fromEntries(moved)) ?? {};
}

export function playerDoorDelta(
    before: Doors,
    after: Doors
): MapStateDelta['doors'] {
    const changed = Object.entries(after).filter(
        ([edge, door]) => door.open !== before[edge]?.open
    );

    const gone = Object.keys(before).filter((edge) => !(edge in after));

    if (!changed.length && !gone.length) return undefined;

    return {
        ...Object.fromEntries(changed),
        ...Object.fromEntries(gone.map((edge) => [edge, null])),
    };
}
