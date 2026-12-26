import type { StrikeBackRequest } from '@/lib/utils/abilities/engine/core/types';
import { counterStrike } from '@/lib/utils/battle/attack/counter-strike';
import {
    answerStrikeBacks,
    blockStrikeChecks,
    isAnswered,
} from '@/lib/utils/battle/attack-phase/strike-back';
import type {
    StrikeResolution,
    StrikeRunContext,
} from '@/lib/utils/battle/checks/resolve-strike';
import type { BattleParticipant } from '@/types/battle';
import type { PendingCheck } from '@/types/battle/checks';

/** The strike backs a check branch asked for, against the strike that opened the check */
export function answerCheckStrikes(
    participants: BattleParticipant[],
    check: PendingCheck,
    requests: readonly StrikeBackRequest[],
    ctx: StrikeRunContext
): StrikeResolution {
    const { event, ownerId } = check;

    const nothing = {
        participants,
        actions: [],
        sceneState: ctx.sceneState,
    };

    if (
        !requests.length ||
        !('actorId' in event && event.actorId) ||
        !('attackKind' in event && event.attackKind)
    )
        return nothing;

    const attackerId = event.actorId;

    const attack = { type: event.attackKind };

    const answered = answerStrikeBacks({
        ...ctx,
        participants,
        attackerId,
        defenderId: ownerId,
        attackKind: event.attackKind,
        requests,
        context: check.strike ?? { first: true, blocked: false },
        strike: (provoked, from) => {
            const answer = counterStrike({
                ...ctx,
                participants: from?.participants ?? participants,
                attackerId,
                defenderId: ownerId,
                attack,
                provoked,
            });

            return (
                answer && {
                    participants: answer.participants,
                    actions: [answer.battleAction],
                    sceneState: answer.sceneState,
                }
            );
        },
    });

    return check.strike?.id && isAnswered(answered)
        ? {
              ...answered,
              participants: blockStrikeChecks(
                  answered.participants,
                  check.strike.id
              ),
          }
        : answered;
}
