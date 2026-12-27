import { z } from 'zod';

import { DEFENSIVE_SKILLS } from '../../rules/combat/defensive';
import { withWfrpState } from '../../rules/state';
import { applyChanges, requireCanon, requireOwnTurnActor } from './preamble';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    applyMainActionUsed,
    type BattleMutationContext,
    BattleRuleError,
    canPay,
    type MutationResult,
    textRef,
} from '@/lib/utils/battle/kit';

export const defensiveSchema = z
    .object({
        participantId: z.string().min(1),
        skill: z.enum(DEFENSIVE_SKILLS),
    })
    .strict();

export type DefensiveBody = z.infer<typeof defensiveSchema>;

const LOG = {
    parry: (name: string) => textRef('battleWfrp.log.defensiveParry', { name }),
    dodge: (name: string) => textRef('battleWfrp.log.defensiveDodge', { name }),
    magick: (name: string) =>
        textRef('battleWfrp.log.defensiveMagick', { name }),
};

/** On the Defensive (an Action): +2 SL on the chosen defence until the fighter's next turn; any Aim is lost (p162) */
export function defensiveMutation(
    ctx: BattleMutationContext,
    body: DefensiveBody
): MutationResult {
    requireCanon(ctx);

    const actor = requireOwnTurnActor(ctx, body.participantId);

    if (
        !canPay(
            actor,
            { kind: 'main', use: 'action:defensive' },
            ctx.meta.rules
        )
    )
        throw new BattleRuleError('action_used', API_ERRORS.ACTION_USED);

    const next = withWfrpState(
        applyMainActionUsed(actor, ctx.meta.rules, 'action:defensive'),
        {
            defensive: { skill: body.skill },
            aim: undefined,
        }
    );

    return applyChanges(
        ctx,
        actor,
        [next],
        LOG[body.skill](actor.basicInfo.name)
    );
}
