import {
    findParticipant,
    isActive,
} from '@/lib/utils/abilities/engine/core/participants';
import { eventTargetIds } from '@/lib/utils/abilities/engine/core/run/events';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { isAdjacent } from '@/lib/utils/battle/grid/occupancy';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export function allyNextToTarget({
    owner,
    event,
    participants,
    map,
    adjacent = (a, b) => isAdjacent(a, b, gridOf(map)),
}: {
    owner: BattleParticipant;
    event: AbilityEvent | null;
    participants: BattleParticipant[];
    map?: BattleMapConfig | null;
    adjacent?: (a: BattleParticipant, b: BattleParticipant) => boolean;
}): boolean {
    const target = event
        ? eventTargetIds(event)
              .map((id) => findParticipant(participants, id))
              .find((p) => !!p)
        : undefined;

    if (!target) return false;

    return participants.some(
        (p) =>
            p.basicInfo.id !== owner.basicInfo.id &&
            p.basicInfo.side === owner.basicInfo.side &&
            isActive(p) &&
            adjacent(p, target)
    );
}
