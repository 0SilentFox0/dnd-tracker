import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    type BattleMutationContext,
    BattleRuleError,
    type MutationResult,
    rejectAction,
    requireActor,
} from '@/lib/utils/battle/kit';
import { checkMorale } from '@/systems/morale/rules/check/check';
import type { PendingMoraleCheckPayload } from '@/systems/morale/rules/check/threshold';
import {
    pendingMoraleOf,
    withPendingMorale,
} from '@/systems/morale/rules/state';
import type { MoraleCheckInput } from '@/systems/morale/server/battle/schema';

export function moraleCheckMutation(
    ctx: BattleMutationContext,
    data: MoraleCheckInput
): MutationResult {
    if (!ctx.meta.rules.morale.enabled)
        rejectAction(API_ERRORS.BATTLE_MORALE_DISABLED);

    const participant = requireActor(ctx, data.participantId, {
        missing: API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE,
        forbidden: API_ERRORS.FORBIDDEN,
    });

    const pending = pendingMoraleOf(ctx.scene.sceneState);

    if (pending?.participantId === data.participantId) {
        throw new BattleRuleError(
            'action_used',
            API_ERRORS.BATTLE_MORALE_ALREADY_CHECKED
        );
    }

    if (participant.battleData.extraTurnActive) {
        throw new BattleRuleError(
            'action_used',
            API_ERRORS.BATTLE_MORALE_EXTRA_TURN
        );
    }

    const moraleResult = checkMorale(
        participant,
        data.d10Roll,
        ctx.participants
    );

    const pendingMoraleCheck: PendingMoraleCheckPayload = {
        participantId: data.participantId,
        d10Roll: data.d10Roll,
        moraleResult,
    };

    return {
        participants: ctx.participants,
        pending: ctx.pending,
        scene: {
            sceneState:
                withPendingMorale(ctx.scene.sceneState, pendingMoraleCheck) ??
                null,
        },
        events: [],
        response: { moraleResult },
    };
}
