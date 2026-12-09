import { z } from 'zod';

import { skillTarget, value } from '../../rules/characteristics/derive';
import {
    loseMomentum,
} from '../../rules/combat/momentum';
import {
    armourPenaltyFor,
    participantChars,
} from '../../rules/combat/participant';
import { parryTargetOf } from '../../rules/combat/resolve-attack';
import {
    isInFighting,
    withoutTradeMarker,
    withTradeMarker,
} from '../../rules/combat/trade-markers';
import { selfSlMod, selfTestMod } from '../../rules/conditions/test-mod';
import { editionOf } from '../../rules/edition';
import { resolvePercentileTest } from '../../rules/percentile';
import { hasTalent } from '../../rules/traits/talents';
import { applyChanges, reject, requireCanon, requireOwnTurnActor } from './preamble';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { isAdjacentOnMap } from '@/lib/utils/battle/grid/adjacency';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import {
    type BattleMutationContext,
    BattleRuleError,
    inPlay,
    isHostile,
    movementBudget,
    type MutationResult,
    REJECT,
    textRef,
} from '@/lib/utils/battle/kit';
import { rngOf } from '@/lib/utils/common/rng';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import type { BattleParticipant } from '@/types/battle';

export const TALENT_ACTIONS = ['distract', 'inFighter'] as const;

const DISTRACT_RANGE_FT = 6;

export const talentActionSchema = z
    .object({
        participantId: z.string().min(1),
        targetId: z.string().min(1),
        talent: z.enum(TALENT_ACTIONS),
        roll: z.number().int().min(1).max(100).optional(),
        serverRoll: z.boolean().optional(),
    })
    .strict();

export type TalentActionBody = z.infer<typeof talentActionSchema>;

const feetBetween = (
    ctx: BattleMutationContext,
    a: BattleParticipant,
    b: BattleParticipant
): number => {
    const pa = a.battleData.position;

    const pb = b.battleData.position;

    if (!pa || !pb) return Infinity;

    return (
        Math.max(Math.abs(pa.x - pb.x), Math.abs(pa.y - pb.y)) *
        cellFeetOf(ctx.meta.rules)
    );
};

function skillOf(
    actor: BattleParticipant,
    body: TalentActionBody,
    edition: ReturnType<typeof editionOf>
) {
    const chars = participantChars(actor);

    if (body.talent === 'inFighter')
        return { key: 'melee', target: parryTargetOf(actor, edition) };

    const options = [
        { key: 'athletics', skill: skillTarget(chars, 'athletics') },
        { key: 'performance', skill: skillTarget(chars, 'performance') },
        {
            key: 'sleight-of-hand',
            skill: skillTarget(chars, 'sleight-of-hand'),
        },
    ].flatMap((o) => (o.skill ? [{ key: o.key, target: o.skill.target }] : []));

    if (options.length === 0)
        throw reject(WFRP_ERRORS.TALENT_ACTION_SKILL_MISSING);

    return options.reduce((a, b) => (b.target > a.target ? b : a));
}

/** Distract (Move, Athletics/Performance/Sleight of Hand vs Perception) and the In-Fighter grip (Action, Melee vs Melee), p118 and p121 */
export function talentActionMutation(
    ctx: BattleMutationContext,
    body: TalentActionBody
): MutationResult {
    requireCanon(ctx);

    const edition = editionOf(ctx.meta.rules);

    const actor = requireOwnTurnActor(ctx, body.participantId);

    if (!hasTalent(actor, body.talent))
        throw reject(WFRP_ERRORS.TALENT_ACTION_NO_TALENT);

    const target = ctx.participants.find(
        (p) => p.basicInfo.id === body.targetId
    );

    if (
        !target ||
        target.basicInfo.id === actor.basicInfo.id ||
        !inPlay(target) ||
        !isHostile(ctx.meta.map, actor, target)
    )
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE
        );

    const distract = body.talent === 'distract';

    if (distract) {
        if ((actor.battleData.movementUsed ?? 0) > 0)
            throw reject(WFRP_ERRORS.TALENT_ACTION_MOVE_USED);

        if (feetBetween(ctx, actor, target) > DISTRACT_RANGE_FT)
            throw reject(WFRP_ERRORS.TALENT_ACTION_RANGE);
    } else {
        if (actor.actionFlags.hasUsedAction)
            throw new BattleRuleError('action_used', API_ERRORS.ACTION_USED);

        if (!isAdjacentOnMap(ctx.meta.map, actor, target))
            throw reject(WFRP_ERRORS.TALENT_ACTION_RANGE);
    }

    if (body.roll === undefined && !body.serverRoll)
        throw reject(REJECT.rollsRequired);

    const own = skillOf(actor, body, edition);

    const rng = rngOf(ctx);

    const mine = resolvePercentileTest({
        target: own.target + selfTestMod(actor, 'test', edition),
        slModifier:
            selfSlMod(actor, edition) + armourPenaltyFor(actor, own.key),
        slModel: edition.slModel,
        mode: 'normal',
        rng,
        presetRoll: body.serverRoll ? undefined : body.roll,
    });

    const tChars = participantChars(target);

    const theirs = resolvePercentileTest({
        target:
            (distract
                ? (skillTarget(tChars, 'perception')?.target ?? value(tChars, 'i'))
                : parryTargetOf(target, edition)) +
            selfTestMod(target, 'test', edition),
        slModifier: selfSlMod(target, edition),
        slModel: edition.slModel,
        mode: 'normal',
        rng,
    });

    const passed = mine.outcome === 'success' || mine.outcome === 'critical';

    const won =
        edition.opposedModel === 'higherSl'
            ? mine.sl >= theirs.sl
            : passed && mine.sl > theirs.sl;

    const round = ctx.scene.round;

    const id = actor.basicInfo.id;

    const spent = distract
        ? {
              ...actor,
              battleData: {
                  ...actor.battleData,
                  movementUsed: movementBudget(actor, ctx.meta.rules),
              },
          }
        : { ...actor, actionFlags: { ...actor.actionFlags, hasUsedAction: true } };

    const hit = won
        ? withTradeMarker(
              distract ? loseMomentum(target) : target,
              distract ? 'distracted' : 'inFighting',
              id,
              round
          )
        : target;

    const key = distract ? 'distract' : 'inFighting';

    return applyChanges(
        ctx,
        actor,
        [spent, hit],
        textRef(`battleWfrp.log.${key}${won ? 'Win' : 'Lose'}`, {
            name: actor.basicInfo.name,
            target: target.basicInfo.name,
            sl: mine.sl,
            foeSl: theirs.sl,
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
        [withoutTradeMarker(loseMomentum(actor), 'inFighting')],
        textRef('battleWfrp.log.inFightingLeave', {
            name: actor.basicInfo.name,
        })
    );
}
