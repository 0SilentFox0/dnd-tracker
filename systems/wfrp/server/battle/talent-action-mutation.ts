import { z } from 'zod';

import { skillTarget, value } from '../../rules/characteristics/derive';
import { loseMomentum } from '../../rules/combat/momentum';
import {
    armourPenaltyFor,
    participantChars,
} from '../../rules/combat/participant';
import { parryTargetOf } from '../../rules/combat/resolve-attack';
import { selfSlMod, selfTestMod } from '../../rules/conditions/test-mod';
import { editionOf } from '../../rules/edition';
import { resolvePercentileTest } from '../../rules/percentile';
import { combatTestEdge } from '../../rules/percentile/test-bonus';
import { skillDef } from '../../rules/skills/catalog';
import { hasTalent } from '../../rules/traits/talents';
import {
    applyChanges,
    reject,
    requireCanon,
    requireOwnTurnActor,
} from './preamble';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    type BattleMutationContext,
    BattleRuleError,
    canPay,
    economyOf,
    feetBetween,
    inPlay,
    isAdjacentOnMap,
    isHostile,
    movementBudget,
    type MutationResult,
    REJECT,
    textRef,
} from '@/lib/utils/battle/kit';
import { rngOf } from '@/lib/utils/common/rng';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { withTradeMarker } from '@/systems/wfrp/rules/combat/maneuvers/trade-markers';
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

/** Distract costs the Move and a near foe, the grip an Action and an adjacent one */
function assertTalentUsable(
    ctx: BattleMutationContext,
    actor: BattleParticipant,
    target: BattleParticipant,
    distract: boolean
) {
    if (distract) {
        if ((actor.battleData.movementUsed ?? 0) > 0)
            throw reject(WFRP_ERRORS.TALENT_ACTION_MOVE_USED);

        const feet = feetBetween(actor, target, ctx.meta.map, ctx.meta.rules);

        if (feet !== null && feet > DISTRACT_RANGE_FT)
            throw reject(WFRP_ERRORS.TALENT_ACTION_RANGE);
    } else {
        if (
            !canPay(
                actor,
                { kind: 'main', use: 'action:inFighting' },
                ctx.meta.rules
            )
        )
            throw new BattleRuleError('action_used', API_ERRORS.ACTION_USED);

        if (!isAdjacentOnMap(ctx.meta.map, actor, target))
            throw reject(WFRP_ERRORS.TALENT_ACTION_RANGE);
    }
}

function opposedTest(
    ctx: BattleMutationContext,
    body: TalentActionBody,
    { actor, target }: { actor: BattleParticipant; target: BattleParticipant }
) {
    const edition = editionOf(ctx.meta.rules);

    const distract = body.talent === 'distract';

    const own = skillOf(actor, body, edition);

    const rng = rngOf(ctx);

    const geo = { map: ctx.meta.map, rules: ctx.meta.rules };

    const myEdge = combatTestEdge(
        ctx.participants,
        actor,
        {
            skill: own.key,
            characteristic: skillDef(own.key)?.characteristic ?? 'ag',
            opponentId: target.basicInfo.id,
        },
        geo
    );

    const theirEdge = combatTestEdge(
        ctx.participants,
        target,
        {
            skill: distract ? 'perception' : 'melee',
            characteristic: distract ? 'i' : 'ws',
            opponentId: actor.basicInfo.id,
        },
        geo
    );

    const mine = resolvePercentileTest({
        target: own.target + selfTestMod(actor, 'test', edition),
        slModifier:
            selfSlMod(actor, edition) +
            armourPenaltyFor(actor, own.key) +
            myEdge.sl,
        slModel: edition.slModel,
        mode: myEdge.mode,
        unitsSl: myEdge.unitsSl,
        rng,
        presetRoll: body.serverRoll ? undefined : body.roll,
    });

    const tChars = participantChars(target);

    const theirs = resolvePercentileTest({
        target:
            (distract
                ? (skillTarget(tChars, 'perception')?.target ??
                  value(tChars, 'i'))
                : parryTargetOf(target, edition)) +
            selfTestMod(target, 'test', edition),
        slModifier: selfSlMod(target, edition) + theirEdge.sl,
        slModel: edition.slModel,
        mode: theirEdge.mode,
        unitsSl: theirEdge.unitsSl,
        rng,
    });

    return { mine, theirs };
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

    assertTalentUsable(ctx, actor, target, distract);

    if (body.roll === undefined && !body.serverRoll)
        throw reject(REJECT.rollsRequired);

    const { mine, theirs } = opposedTest(ctx, body, { actor, target });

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
        : economyOf(ctx.meta.rules).lose(actor, ['main'], {
              price: 'ability',
          });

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
