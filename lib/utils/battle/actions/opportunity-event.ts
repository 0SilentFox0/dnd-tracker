/** The `opportunity` event of one creature: who listens, what it asks for and which asks go unused */
import {
    findParticipant,
    replaceParticipant,
    resolvedAbilitiesOf,
} from '@/lib/utils/abilities/engine/core/participants';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { refundUse } from '@/lib/utils/abilities/engine/core/run/usage';
import type {
    AbilityRunContext,
    FreeStrikeRequest,
} from '@/lib/utils/abilities/engine/core/types';
import type { BattleParticipant } from '@/types/battle';

type On = 'leaveReach' | 'critical';

export interface Opportunity {
    on: On;
    ownerId: string;
    foeId: string;
}

export const awaitsOpportunity = (p: BattleParticipant, on: On): boolean =>
    resolvedAbilitiesOf(p).some(
        ({ trigger }) =>
            trigger.event === 'opportunity' &&
            (trigger.on === on || trigger.on === 'any')
    );

export function raiseOpportunity(
    participants: BattleParticipant[],
    { on, ownerId, foeId }: Opportunity,
    ctx: AbilityRunContext
) {
    const requests: FreeStrikeRequest[] = [];

    const run = runAbilities(
        participants,
        { type: 'opportunity', on, actorId: ownerId, targetId: foeId },
        { ...ctx, onFreeStrike: (r) => requests.push(r) }
    );

    return {
        participants: run.participants,
        messages: run.messages,
        requests,
    };
}

/** One opportunity is one strike: the other requests cost their abilities nothing */
export function refundRequests(
    participants: BattleParticipant[],
    requests: readonly FreeStrikeRequest[],
    used?: FreeStrikeRequest
): BattleParticipant[] {
    return requests
        .filter((r) => r !== used && r.refundable)
        .reduce((ps, { ownerId, ability }) => {
            const owner = findParticipant(ps, ownerId);

            return owner
                ? replaceParticipant(
                      ps,
                      refundUse(owner, ability.key, ability.limits?.pool)
                  )
                : ps;
        }, participants);
}
