import { projectFields } from './field-rules';
import { MAP_FIELDS } from './player-fields';
import { withoutZoneSecrets } from './player-zones';

import { openedMap } from '@/lib/utils/battle/fog/opened-map';
import type {
    FogContext,
    FogSight,
} from '@/lib/utils/battle/fog/participant-visibility';
import type { PartySight } from '@/lib/utils/battle/fog/party-sight';
import {
    hazardsForPlayers,
    zonesOfPlayers,
} from '@/lib/utils/battle/fog/unseen-hazards';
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
} from '@/types/battle-grid';

export interface MapViewer {
    /** What the party sees */
    sight: Pick<
        PartySight,
        'visible' | 'mode' | 'hiddenIds' | 'seesWithoutFog'
    >;
    participants: BattleParticipant[];
    dmUserIds: DmIds;
    /** Whose copy it is; null for the channel of all players, which carries nothing personal */
    userId: string | null;
}

/** The map without what the viewer may not know. A delta compares two of these, so a secret needs no rule of its own there. */
export function mapForPlayer(
    map: BattleMapConfig,
    { sight, participants, dmUserIds, userId }: MapViewer
): BattleMapConfig {
    const viewer = { userId, isDM: false, dmUserIds };

    const { visible, mode, hiddenIds } = sight;

    const sees = visible
        ? (cell: string) => visible.has(cell)
        : sight.seesWithoutFog;

    // first, while every cell still names the zone it is of
    const told = withoutZoneSecrets(map, {
        hiddenIds,
        sees,
        participants,
        dmUserIds,
    });

    const known = withoutDmSensors(
        withoutHiddenZones(
            hazardsForPlayers(
                told,
                sees && { has: sees },
                participants,
                dmUserIds
            ),
            viewer,
            participants
        ),
        viewer,
        participants
    );

    // under any other fog the browser itself counts what is seen, from the true walls
    const shown =
        visible && mode === 'reveal'
            ? openedMap(
                  known,
                  visible,
                  zonesOfPlayers(map, participants, dmUserIds)
              )
            : known;

    return modeMapForPlayer(
        shown,
        participants,
        playerIdsOf(participants, dmUserIds)
    );
}

const KNOWN_KEYS = [
    'terrain',
    'spellZones',
    'sensors',
    'wallSegments',
    'blocked',
    'sightBlocked',
    'walls',
    'bars',
    'lights',
    'look',
    ...MODE_MAP_KEYS,
] as const;

export function playerMap(
    map: BattleMapConfig,
    viewer: MapViewer
): BattleMapConfig {
    const known = mapForPlayer(map, viewer);

    return projectFields(known, MAP_FIELDS, {
        ...pickKeys(known, KNOWN_KEYS),
        doors: withoutLocks(known.doors),
    });
}

type Doors = Record<string, DoorState>;

export function withoutLocks(doors: Doors | undefined): Doors | undefined {
    if (!doors || !Object.values(doors).some((d) => d.locked)) return doors;

    return Object.fromEntries(
        Object.entries(doors).map(([edge, { open }]) => [edge, { open }])
    );
}

/** What was done to the doors as a player sees it: a door that only got a lock is not among them */
function playerDoorState({ map, doors }: FogContext): Doors {
    const base = baseDoorsOf(map?.doors);

    const moved = Object.entries(doors ?? {}).filter(
        ([edge, door]) => door.open !== base?.[edge]?.open
    );

    return withoutLocks(Object.fromEntries(moved)) ?? {};
}

/** Under the fog the DM opens by hand the state is already in the map: a list of what was changed would name what is hidden */
export const playerMapState = (
    ctx: FogContext,
    { mode }: Pick<FogSight, 'mode'>
): BattleMapState => ({
    removedEdges: mode === 'reveal' ? [] : (ctx.removedEdges ?? []),
    doors: mode === 'reveal' ? {} : playerDoorState(ctx),
    ...(ctx.fog && { fog: ctx.fog }),
});
