import type { TurnStartCheck } from '@/lib/utils/rules/systems/types';
import type { TurnGateOutcome } from '@/lib/utils/systems-kit/battle-view';
import type { MoraleCheckResult } from '@/systems/morale/rules/check/threshold';
import { pendingMoraleOf } from '@/systems/morale/rules/state';

export function moraleOutcome(
    r:
        | Pick<MoraleCheckResult, 'hasExtraTurn' | 'shouldSkipTurn'>
        | null
        | undefined
): TurnGateOutcome {
    return r?.hasExtraTurn ? 'extra' : r?.shouldSkipTurn ? 'skip' : 'none';
}

export const moraleOutcomeOf: TurnStartCheck['outcomeOf'] = (
    sceneState,
    participantId
) => {
    const payload = pendingMoraleOf(sceneState);

    return payload?.participantId === participantId
        ? moraleOutcome(payload.moraleResult)
        : undefined;
};
