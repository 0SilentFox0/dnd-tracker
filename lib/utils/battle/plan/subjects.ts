import { isObject } from '@/lib/utils/abilities/engine/core/participants';
import { originalSide } from '@/lib/utils/battle/turn/victory/original-side';
import type { BattleParticipant } from '@/types/battle';
import type { Who } from '@/types/battle/plan';

export const countsForSide = (p: BattleParticipant): boolean =>
    !isObject(p) && !p.basicInfo.isExtraTurnSlot;

export function whoMatches(who: Who, p: BattleParticipant): boolean {
    if (who === 'any') return countsForSide(p);

    if ('participantId' in who) return p.basicInfo.id === who.participantId;

    return countsForSide(p) && originalSide(p) === who.side;
}
