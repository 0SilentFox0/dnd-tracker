import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

interface ZoneViewer {
    userId: string | null;
    isDM: boolean;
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

    const { spellZones, terrain, ...rest } = map;

    const shownZones = Object.fromEntries(
        Object.entries(spellZones).filter(([id]) => !hidden.has(id))
    );

    const shownTerrain = Object.fromEntries(
        Object.entries(terrain ?? {}).filter(
            ([, c]) => !c.zoneId || !hidden.has(c.zoneId)
        )
    );

    return {
        ...rest,
        ...(Object.keys(shownTerrain).length > 0 && { terrain: shownTerrain }),
        ...(Object.keys(shownZones).length > 0 && { spellZones: shownZones }),
    };
}
