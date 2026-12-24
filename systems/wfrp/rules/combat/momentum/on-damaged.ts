import { hasMomentum, loseMomentum } from './hold';

import { replaceParticipant } from '@/lib/utils/battle/kit';
import type { DamagedHook } from '@/lib/utils/rules/systems/types';

export const wfrpMomentumOnDamage: DamagedHook = (ctx, result) => {
    if (ctx.amount <= 0 || !hasMomentum(result.participant)) return result;

    const participant = loseMomentum(result.participant);

    return {
        ...result,
        participant,
        participants: replaceParticipant(result.participants, participant),
    };
};
