import { runMechanicsOnce } from './mechanic-turn';

import { takesTurn } from '@/lib/utils/abilities/engine/core/participants';
import type { AbilityRunContext } from '@/lib/utils/abilities/engine/core/types';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

/** Turn-start mechanics of the first to act, who gets no `turnStart` in round 1 */
export function fireFirstTurnMechanics(
    order: BattleParticipant[],
    ctx: AbilityRunContext
): { participants: BattleParticipant[]; messages: LogLine[] } {
    const first = order.find((p) => takesTurn(p, ctx.round));

    const run = first && runMechanicsOnce(order, first.basicInfo.id, ctx);

    return run
        ? { participants: run.participants, messages: run.messages }
        : { participants: order, messages: [] };
}
