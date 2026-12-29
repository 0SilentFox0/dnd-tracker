import {
    findParticipant,
    mergeParticipants,
} from '@/lib/utils/abilities/engine/core/participants';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import {
    awaitsOpportunity,
    raiseOpportunity,
    refundRequests,
} from '@/lib/utils/battle/actions/opportunity-event';
import { appendHpChanges } from '@/lib/utils/battle/common/action-flow';
import { namedStrike } from '@/lib/utils/battle/log/mechanic-lines';
import type {
    AfterAttackCtx,
    AfterAttackResult,
} from '@/lib/utils/rules/systems/types';
import type { BattleAction } from '@/types/battle/actions';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface ProvokedInput
    extends Pick<
        AfterAttackCtx,
        | 'participants'
        | 'attackerId'
        | 'defenderId'
        | 'criticalEffect'
        | 'round'
        | 'rules'
        | 'sceneState'
    > {
    rng: Rng;
    map?: BattleMapConfig | null;
    strike: AfterAttackCtx['counterStrike'];
}

/**
 * A critical effect that gives the defender a free strike; neither taken from nor stopped by its reaction.
 * Null when the defender has nothing that listens; otherwise the strike counts as answered even if none is made.
 */
export function answerProvocation(
    input: ProvokedInput
): AfterAttackResult | null {
    if (input.criticalEffect?.effect.type !== 'provoke_opportunity_attack')
        return null;

    const owner = findParticipant(input.participants, input.defenderId);

    if (!owner || !awaitsOpportunity(owner, 'critical')) return null;

    const { round, rng, map, rules, sceneState } = input;

    const raised = raiseOpportunity(
        input.participants,
        { on: 'critical', ownerId: input.defenderId, foeId: input.attackerId },
        { round, rng, map, rules }
    );

    const [request] = raised.requests;

    const answer = request
        ? input.strike(true, {
              participants: raised.participants,
              sceneState,
          })
        : null;

    const after = answer
        ? mergeParticipants(raised.participants, answer.participants)
        : raised.participants;

    const hurt: Pick<BattleAction, 'hpChanges'> = { hpChanges: [] };

    appendHpChanges(hurt, input.participants, raised.participants);

    return {
        messages: raised.messages,
        hpChanges: hurt.hpChanges,
        participants: refundRequests(
            after,
            raised.requests,
            answer ? request : undefined
        ),
        // the foe is not leaving here: the strike answers the fumble
        actions: (answer?.actions ?? []).map((action) =>
            namedStrike(action, 'struckBy', {
                rules,
                owner,
                ability: request!.ability,
            })
        ),
        sceneState: answer?.sceneState ?? sceneState,
        handled: true,
    };
}
