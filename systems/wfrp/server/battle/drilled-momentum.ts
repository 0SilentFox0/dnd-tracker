import { drilledNeighbours } from '../../rules/combat/drilled';
import { loseMomentum, withMomentum } from '../../rules/combat/momentum';
import { hasTalent } from '../../rules/traits/talents';
import { applyChanges, reject } from './preamble';

import {
    type BattleMutationContext,
    type MutationResult,
    textRef,
} from '@/lib/utils/battle/kit';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import type { BattleParticipant } from '@/types/battle';

/** Drilled: losing Momentum hands it to the adjacent drilled allies */
export function drilledTransfer(
    ctx: BattleMutationContext,
    actor: BattleParticipant,
    allyIds: string[]
): MutationResult {
    if (!hasTalent(actor, 'drilled'))
        throw reject(WFRP_ERRORS.DRILLED_NO_TALENT);

    const near = drilledNeighbours(actor, ctx.participants, ctx.meta.map);

    const allies = allyIds.map((id) => near.find((a) => a.basicInfo.id === id));

    if (allies.some((a) => !a)) throw reject(WFRP_ERRORS.DRILLED_ALLY_INVALID);

    const lifted = (allies as BattleParticipant[]).map((a) =>
        withMomentum(a, true)
    );

    return applyChanges(
        ctx,
        actor,
        [loseMomentum(actor), ...lifted],
        textRef('battleWfrp.log.drilledTransfer', {
            name: actor.basicInfo.name,
            count: lifted.length,
        })
    );
}
