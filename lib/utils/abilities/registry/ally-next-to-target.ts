import { eventTargetIds } from '@/lib/utils/abilities/engine/core/events';
import {
    findParticipant,
    isActive,
} from '@/lib/utils/abilities/engine/core/participants';
import { isAdjacent } from '@/lib/utils/battle/grid/occupancy';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export function allyNextToTarget({
    owner,
    event,
    participants,
    adjacent = (a, b) => isAdjacent(a, b, 'square'), // no map injected: square fallback
}: {
    owner: BattleParticipant;
    event: AbilityEvent | null;
    participants: BattleParticipant[];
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
