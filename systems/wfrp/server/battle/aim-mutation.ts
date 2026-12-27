import { z } from 'zod';

import { withWfrpState } from '../../rules/state';
import {
    applyChanges,
    reject,
    requireCanon,
    requireOwnTurnActor,
} from './preamble';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { AttackType } from '@/lib/constants/battle';
import {
    applyMainActionUsed,
    attackKindOf,
    type BattleMutationContext,
    BattleRuleError,
    canPay,
    isActive,
    isHostile,
    type MutationResult,
    textRef,
} from '@/lib/utils/battle/kit';

export const aimSchema = z
    .object({
        participantId: z.string().min(1),
        targetId: z.string().min(1),
    })
    .strict();

export type AimBody = z.infer<typeof aimSchema>;

/** Aim (an Action): +1 SL to the next ranged attack on this target, lost by any other action or movement (p165) */
export function aimMutation(
    ctx: BattleMutationContext,
    body: AimBody
): MutationResult {
    requireCanon(ctx);

    const actor = requireOwnTurnActor(ctx, body.participantId);

    if (!canPay(actor, { kind: 'main', use: 'action:aim' }, ctx.meta.rules))
        throw new BattleRuleError('action_used', API_ERRORS.ACTION_USED);

    const target = ctx.participants.find(
        (p) => p.basicInfo.id === body.targetId
    );

    const armed = (actor.battleData.attacks ?? []).some(
        (a) => attackKindOf(a.type) === AttackType.RANGED
    );

    if (
        !target ||
        !isActive(target) ||
        !armed ||
        !isHostile(ctx.meta.map, actor, target)
    )
        throw reject(API_ERRORS.ABILITY_TARGET_INVALID);

    const next = withWfrpState(
        applyMainActionUsed(actor, ctx.meta.rules, 'action:aim'),
        {
            aim: { targetId: target.basicInfo.id },
        }
    );

    return applyChanges(
        ctx,
        actor,
        [next],
        textRef('battleWfrp.log.aimed', {
            name: actor.basicInfo.name,
            target: target.basicInfo.name,
        })
    );
}
