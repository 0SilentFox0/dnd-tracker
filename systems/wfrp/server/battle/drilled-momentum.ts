import {
    drilledNeighbours,
    loseMomentum,
    withMomentum,
} from '../../rules/combat/momentum';
import { hasTalent } from '../../rules/traits/talents';
import { applyChanges, reject } from './preamble';

import {
    type BattleMutationContext,
    type MutationResult,
    textRef,
} from '@/lib/utils/battle/kit';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { isInFighting, withoutMarker } from '@/systems/wfrp/rules/combat/maneuvers/trade-markers';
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

    const allies = [...new Set(allyIds)].map((id) => near.find((a) => a.basicInfo.id === id));

    if (allies.some((a) => !a)) throw reject(WFRP_ERRORS.DRILLED_ALLY_INVALID);

    const lifted = (allies as BattleParticipant[]).map((a) =>
        withMomentum(a, true, ctx.meta.rules)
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

/** The grappled fighter spends Momentum to break the In-Fighter's grip */
export function leaveInFighting(
    ctx: BattleMutationContext,
    actor: BattleParticipant
): MutationResult {
    if (!isInFighting(actor)) throw reject(WFRP_ERRORS.TALENT_ACTION_NO_TALENT);

    return applyChanges(
        ctx,
        actor,
        [withoutMarker(loseMomentum(actor), 'inFighting')],
        textRef('battleWfrp.log.inFightingLeave', {
            name: actor.basicInfo.name,
        })
    );
}
