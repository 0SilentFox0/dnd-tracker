import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import {
    footprintDistance,
    gridOf,
    parseCellKey,
} from '@/lib/utils/battle/grid/geometry';
import { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const NONE: ReadonlySet<string> = new Set();

export const hasIllusions = (
    map: BattleMapConfig | null | undefined
): boolean =>
    !!map?.spellZones && Object.values(map.spellZones).some((z) => z.illusion);

function truesightRange(
    viewer: BattleParticipant,
    participants: BattleParticipant[]
): number {
    return Math.max(
        0,
        ...collectModifiers(
            withSelf(participants, viewer),
            viewer.basicInfo.id,
            {
                flag: 'sense',
            }
        ).flags.map((f) =>
            f.flag === 'sense' && f.sense === 'truesight' ? f.range : 0
        )
    );
}

interface IllusoryOptions {
    /** Count a study by anyone on the viewer's side (fog of war is per side). */
    bySide?: boolean;
    cellFeet: number;
}

/** Cells of illusion zones the viewer sees through: studied by them, or inside their truesight. */
export function illusoryCellsFor(
    map: BattleMapConfig | null | undefined,
    viewer: BattleParticipant,
    participants: BattleParticipant[] = [viewer],
    { bySide = false, cellFeet }: IllusoryOptions
): ReadonlySet<string> {
    if (!map?.terrain || !hasIllusions(map)) return NONE;

    const knowers = new Set(
        bySide
            ? participants
                  .filter((p) => p.basicInfo.side === viewer.basicInfo.side)
                  .map((p) => p.basicInfo.id)
            : [viewer.basicInfo.id]
    );

    const range = truesightRange(viewer, participants);

    const grid = gridOf(map);

    const from = range > 0 && isOnMap(viewer) ? cellsOf(viewer, grid) : [];

    const out = new Set<string>();

    for (const [key, cell] of Object.entries(map.terrain)) {
        const zone = cell.zoneId ? map.spellZones?.[cell.zoneId] : undefined;

        if (!zone?.illusion) continue;

        if (
            zone.seenThroughBy?.some((id) => knowers.has(id)) ||
            (from.length > 0 &&
                footprintDistance(from, [parseCellKey(key)], grid) * cellFeet <=
                    range)
        )
            out.add(key);
    }

    return out.size ? out : NONE;
}
