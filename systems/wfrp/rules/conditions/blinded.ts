import { conditionLocked } from './condition-rules';
import { conditionLevel } from './levels';
import { reduceWfrpCondition } from './reduce';

import { findParticipant, isActive, replaceParticipant } from '@/lib/utils/battle/kit';
import type { TurnHook, TurnSubjectCtx } from '@/lib/utils/rules/systems/types';

/** Blinded (p185): one level is removed at the end of the bearer's turn */
export const wfrpBlindedTurnEnd: TurnHook<TurnSubjectCtx> = (ctx) => {
    const p = findParticipant(ctx.participants, ctx.id);

    if (!p || !isActive(p) || conditionLevel(p, 'blinded') === 0 || conditionLocked(p, 'blinded'))
        return { participants: ctx.participants, messages: [] };

    return {
        participants: replaceParticipant(
            ctx.participants,
            reduceWfrpCondition(p, 'blinded', 1).participant
        ),
        messages: [],
    };
};
