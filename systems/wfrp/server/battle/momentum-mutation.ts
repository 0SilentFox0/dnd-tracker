import { z } from 'zod';

import { skillTarget } from '../../rules/characteristics/derive';
import {
    dualWielderFree,
    grantSecondAttack,
    hasMomentum,
    loseMomentum,
    secondAttackBlocker,
    withMomentum,
} from '../../rules/combat/momentum';
import {
    armourPenaltyFor,
    participantChars,
} from '../../rules/combat/participant';
import { conditionLevel } from '../../rules/conditions/levels';
import { selfSlMod, selfTestMod } from '../../rules/conditions/test-mod';
import { editionOf } from '../../rules/edition';
import { resolvePercentileTest } from '../../rules/percentile/resolve';
import { assertParticipantMomentum, requireOwnTurnActor } from './preamble';

import { textRef } from '@/lib/i18n/text-ref';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { newBattleAction } from '@/lib/utils/battle/common/new-action';
import { logFields } from '@/lib/utils/battle/log/lines';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { battleActionToEvent, BattleRuleError } from '@/lib/utils/battle/store';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { rngOf } from '@/lib/utils/common/rng';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';

const base = { participantId: z.string().min(1) };

export const momentumSchema = z
    .discriminatedUnion('mode', [
        z.object({
            mode: z.literal('secondAttack'),
            ...base,
            serverRoll: z.boolean().optional(),
        }),
        z.object({
            mode: z.literal('leadership'),
            ...base,
            allyId: z.string().min(1),
            roll: z.number().int().min(1).max(100).optional(),
            serverRoll: z.boolean().optional(),
        }),
    ])
    .refine(
        (d) => d.mode !== 'leadership' || d.roll !== undefined || d.serverRoll,
        { message: REJECT.rollsRequired, path: ['roll'] }
    );

export type MomentumBody = z.infer<typeof momentumSchema>;

const reject = (
    message: string,
    code: 'action_rejected' | 'invalid_target' = 'action_rejected'
) => new BattleRuleError(code, message);

type Actor = BattleMutationContext['participants'][number];

type At = { battleId: string; round: number };

function secondAttack(
    ctx: BattleMutationContext,
    actor: Actor,
    freeSecond: boolean,
    at: At
): MutationResult {
    const id = actor.basicInfo.id;

    const blocker = secondAttackBlocker(actor, ctx.meta.rules);

    if (blocker === 'used') throw reject(WFRP_ERRORS.MOMENTUM_ATTACK_USED);

    if (blocker) throw reject(WFRP_ERRORS.SECOND_ATTACK_UNAVAILABLE);

    const next = grantSecondAttack(actor, freeSecond);

    const action = newBattleAction(
        actor,
        'ability',
        { ...at, targets: [next] },
        {
            actionDetails: {},
            ...logFields(
                textRef('battleWfrp.log.momentumSecondAttack', {
                    name: actor.basicInfo.name,
                })
            ),
        }
    );

    return {
        participants: ctx.participants.map((p) =>
            p.basicInfo.id === id ? next : p
        ),
        pending: ctx.pending,
        events: [battleActionToEvent(action)],
    };
}

function leadership(
    ctx: BattleMutationContext,
    actor: Actor,
    body: Extract<MomentumBody, { mode: 'leadership' }>,
    at: At
): MutationResult {
    const edition = editionOf(ctx.meta.rules);

    const id = actor.basicInfo.id;

    const ally = ctx.participants.find((p) => p.basicInfo.id === body.allyId);

    if (
        !ally ||
        ally.basicInfo.id === id ||
        ally.basicInfo.side !== actor.basicInfo.side ||
        !isActive(ally)
    )
        throw reject(WFRP_ERRORS.LEADERSHIP_ALLY_INVALID, 'invalid_target');

    if (conditionLevel(ally, 'deafened') > 0)
        throw reject(WFRP_ERRORS.LEADERSHIP_ALLY_DEAF, 'invalid_target');

    const skill = skillTarget(participantChars(actor), 'leadership');

    if (!skill) throw reject(WFRP_ERRORS.LEADERSHIP_SKILL_MISSING);

    const result = resolvePercentileTest({
        target: skill.target + selfTestMod(actor, 'test', edition),
        slModifier:
            selfSlMod(actor, edition) + armourPenaltyFor(actor, 'leadership'),
        slModel: edition.slModel,
        mode: 'normal',
        rng: rngOf(ctx),
        presetRoll: body.serverRoll ? undefined : body.roll,
    });

    const won = result.outcome === 'success' || result.outcome === 'critical';

    const spent = loseMomentum(actor);

    const participants = ctx.participants.map((p) => {
        if (p.basicInfo.id === id) return spent;

        return won && p.basicInfo.id === ally.basicInfo.id
            ? withMomentum(p, true)
            : p;
    });

    const action = newBattleAction(
        actor,
        'ability',
        { ...at, targets: [spent] },
        {
            actionDetails: {},
            ...logFields(
                won
                    ? textRef('battleWfrp.log.leadershipTransfer', {
                          name: actor.basicInfo.name,
                          ally: ally.basicInfo.name,
                          sl: result.sl,
                      })
                    : textRef('battleWfrp.log.leadershipFailed', {
                          name: actor.basicInfo.name,
                          sl: result.sl,
                      })
            ),
        }
    );

    return {
        participants,
        pending: ctx.pending,
        events: [battleActionToEvent(action)],
    };
}

export function momentumMutation(
    ctx: BattleMutationContext,
    body: MomentumBody
): MutationResult {
    assertParticipantMomentum(ctx);

    const actor = requireOwnTurnActor(
        ctx,
        body.participantId,
        WFRP_ERRORS.MOMENTUM_NONE
    );

    const freeSecond =
        body.mode === 'secondAttack' && dualWielderFree(actor, ctx.meta.rules);

    if (!hasMomentum(actor) && !freeSecond)
        throw reject(WFRP_ERRORS.MOMENTUM_NONE);

    const at = { battleId: ctx.scene.id, round: ctx.scene.round };

    if (body.mode === 'secondAttack')
        return secondAttack(ctx, actor, freeSecond, at);

    return leadership(ctx, actor, body, at);
}
