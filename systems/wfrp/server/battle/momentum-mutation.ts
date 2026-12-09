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
import { resolveModeSources } from '../../rules/percentile/advantage';
import { resolvePercentileTest } from '../../rules/percentile/resolve';
import { wfrpTestBonus } from '../../rules/percentile/test-bonus';
import { withWfrpState } from '../../rules/state';
import { hasTalent } from '../../rules/traits/talents';
import { drilledTransfer } from './drilled-momentum';
import { assertParticipantMomentum, requireOwnTurnActor } from './preamble';
import { leaveInFighting } from './talent-action-mutation';

import { newBattleAction } from '@/lib/utils/battle/common/new-action';
import {
    battleActionToEvent,
    type BattleMutationContext,
    BattleRuleError,
    isActive,
    logFields,
    type MutationResult,
    REJECT,
    textRef,
} from '@/lib/utils/battle/kit';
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
        z.object({ mode: z.literal('leaveInFighting'), ...base }),
        z.object({
            mode: z.literal('drilled'),
            ...base,
            allyIds: z.array(z.string().min(1)).min(1).max(8),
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

    const bonus = wfrpTestBonus(ctx.participants, id, {
        skill: 'leadership',
        characteristic: skill.characteristic,
        groups: ['inCombat'],
    });

    const modeOf = resolveModeSources(bonus.modes);

    const result = resolvePercentileTest({
        target: skill.target + selfTestMod(actor, 'test', edition),
        slModifier:
            selfSlMod(actor, edition) +
            armourPenaltyFor(actor, 'leadership') +
            bonus.sl +
            modeOf.slMod,
        slModel: edition.slModel,
        mode: modeOf.mode,
        rng: rngOf(ctx),
        presetRoll: body.serverRoll ? undefined : body.roll,
    });

    const won = result.outcome === 'success' || result.outcome === 'critical';

    const spent = loseMomentum(actor);

    const participants = ctx.participants.map((p) => {
        if (p.basicInfo.id === id) return spent;

        if (!won || p.basicInfo.id !== ally.basicInfo.id) return p;

        const lifted = withMomentum(p, true);

        return hasTalent(actor, 'warLeader')
            ? withWfrpState(lifted, { fearTestBy: id })
            : lifted;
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

    if (body.mode === 'leaveInFighting') return leaveInFighting(ctx, actor);

    if (body.mode === 'drilled')
        return drilledTransfer(ctx, actor, body.allyIds);

    if (body.mode === 'secondAttack')
        return secondAttack(ctx, actor, freeSecond, at);

    return leadership(ctx, actor, body, at);
}
