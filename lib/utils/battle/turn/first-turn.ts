import type { AbilityRunContext } from '@/lib/utils/abilities/engine/core/types';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

/** Stub: turn-start mechanics of the first to act, who gets no `turnStart` in round 1 */
export function fireFirstTurnMechanics(
    order: BattleParticipant[],
    _ctx: AbilityRunContext
): { participants: BattleParticipant[]; messages: LogLine[] } {
    return { participants: order, messages: [] };
}
