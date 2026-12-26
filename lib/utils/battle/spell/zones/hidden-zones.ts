import {
    controlledByDm,
    type DmIds,
} from '@/lib/utils/battle/participant/control/control-ownership';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface ZoneViewer {
    userId: string | null;
    isDM: boolean;
    dmUserIds?: DmIds;
}

/** The map as a viewer may draw it: hidden zones show only to the DM and the caster's controller. */
export function withoutHiddenZones(
    map: BattleMapConfig,
    viewer: ZoneViewer,
    participants: BattleParticipant[]
): BattleMapConfig {
    if (viewer.isDM || !map.spellZones) return map;

    const hidden = new Set(
        Object.entries(map.spellZones)
            .filter(
                ([, z]) =>
                    z.hidden &&
                    !(
                        viewer.userId &&
                        participants.some(
                            (p) =>
                                p.basicInfo.id === z.casterId &&
                                p.basicInfo.controlledBy === viewer.userId
                        )
                    )
            )
            .map(([id]) => id)
    );

    if (hidden.size === 0) return map;

    const { spellZones, terrain, wallSegments, ...rest } = map;

    const shownZones = Object.fromEntries(
        Object.entries(spellZones).filter(([id]) => !hidden.has(id))
    );

    const shownTerrain = Object.fromEntries(
        Object.entries(terrain ?? {}).filter(
            ([, c]) => !c.zoneId || !hidden.has(c.zoneId)
        )
    );

    const shownSegments = Object.fromEntries(
        Object.entries(wallSegments ?? {}).filter(
            ([, s]) => !s.zoneId || !hidden.has(s.zoneId)
        )
    );

    return {
        ...rest,
        ...(Object.keys(shownTerrain).length > 0 && { terrain: shownTerrain }),
        ...(Object.keys(shownZones).length > 0 && { spellZones: shownZones }),
        ...(Object.keys(shownSegments).length > 0 && {
            wallSegments: shownSegments,
        }),
    };
}

/** DM-controlled casters' sensors are the DM's secret: players get the map without them. */
export function withoutDmSensors(
    map: BattleMapConfig,
    viewer: ZoneViewer,
    participants: BattleParticipant[]
): BattleMapConfig {
    if (viewer.isDM || !map.sensors) return map;

    const partyIds = new Set(
        participants
            .filter((p) => !controlledByDm(p, viewer.dmUserIds ?? null))
            .map((p) => p.basicInfo.id)
    );

    const shown = Object.fromEntries(
        Object.entries(map.sensors).filter(([, s]) => partyIds.has(s.casterId))
    );

    if (Object.keys(shown).length === Object.keys(map.sensors).length)
        return map;

    const { sensors: _all, ...rest } = map;

    return Object.keys(shown).length ? { ...rest, sensors: shown } : rest;
}
