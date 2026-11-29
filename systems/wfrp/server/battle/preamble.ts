import { editionOf } from '../../rules/edition';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { currentOf, requireActor } from '@/lib/utils/battle/common/control';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleRuleError } from '@/lib/utils/battle/store';
import { assertCanAct } from '@/lib/utils/battle/turn';
import type { BattleParticipant } from '@/types/battle';

/** The participant whose turn it is, able to act and controlled by the caller */
export function requireOwnTurnActor(
    ctx: BattleMutationContext,
    participantId: string,
    message: string = API_ERRORS.ACTION_USED
): BattleParticipant {
    const actor = requireActor(ctx, participantId, {
        missing: API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE,
        forbidden: API_ERRORS.FORBIDDEN,
        inactive: { code: 'action_rejected', message },
    });

    if (currentOf(ctx)?.basicInfo.id !== actor.basicInfo.id)
        throw new BattleRuleError('action_rejected', message);

    assertCanAct(ctx, actor.basicInfo.id);

    return actor;
}

export function assertParticipantMomentum(ctx: BattleMutationContext): void {
    if (editionOf(ctx.meta.rules).momentumModel !== 'participant')
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.MOMENTUM_UNSUPPORTED
        );
}
