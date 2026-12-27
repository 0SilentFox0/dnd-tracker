import { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    applyMainActionUsed,
    battleActionToEvent,
    type BattleMutationContext,
    BattleRuleError,
    canPay,
    inPlay,
    isHostile,
    logFields,
    type MutationResult,
    newBattleAction,
    REJECT,
    textRef,
} from '@/lib/utils/battle/kit';
import { rngOf } from '@/lib/utils/common/rng';
import {
    armourPenaltyFor,
    combatTestEdge,
    COOL_REF,
    coolTarget,
    editionOf,
    isPsychImmune,
    participantChars,
    resolvePercentileTest,
    selfModes,
    selfSlMod,
    selfTest,
    selfTestMod,
    skillTarget,
    WFRP_ERRORS,
} from '@/systems/wfrp/rules/public';
import { requireOwnTurnActor } from '@/systems/wfrp/server/public';
import { isFrenzied } from '@/systems/wfrppsychology/rules/frenzy';
import {
    animosityToward,
    hatesTarget,
} from '@/systems/wfrppsychology/rules/passions';
import {
    psychologyState,
    withPsychologyState,
} from '@/systems/wfrppsychology/rules/state';

export const intimidateSchema = z
    .object({
        participantId: z.string().min(1),
        targetId: z.string().min(1),
        roll: z.number().int().min(1).max(100).optional(),
        serverRoll: z.boolean().optional(),
    })
    .strict();

export type IntimidateBody = z.infer<typeof intimidateSchema>;

const reject = (message: string) =>
    new BattleRuleError('action_rejected', message);

type Actor = BattleMutationContext['participants'][number];

function intimidateTarget(
    ctx: BattleMutationContext,
    actor: Actor,
    body: IntimidateBody
): Actor {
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

    if (hatesTarget(target, actor)) throw reject(WFRP_ERRORS.INTIMIDATE_IMMUNE);

    if (body.roll === undefined && !body.serverRoll)
        throw reject(REJECT.rollsRequired);

    return target;
}

function rollIntimidate(
    ctx: BattleMutationContext,
    actor: Actor,
    target: Actor,
    body: IntimidateBody
) {
    const edition = editionOf(ctx.meta.rules);

    const skill = skillTarget(participantChars(actor), 'intimidate');

    if (!skill) throw reject(WFRP_ERRORS.INTIMIDATE_SKILL_MISSING);

    const modes = selfModes(actor, 'test', edition);

    const edge = combatTestEdge(
        ctx.participants,
        actor,
        {
            skill: 'intimidate',
            characteristic: skill.characteristic,
            opponentId: target.basicInfo.id,
        },
        { map: ctx.meta.map, rules: ctx.meta.rules },
        {
            ...modes,
            disadvantage:
                (modes.disadvantage ?? 0) +
                (animosityToward(actor, target) ? 1 : 0),
        }
    );

    const rng = rngOf(ctx);

    const own = resolvePercentileTest({
        target: skill.target + selfTestMod(actor, 'test', edition),
        slModifier:
            selfSlMod(actor, edition) +
            armourPenaltyFor(actor, 'intimidate') +
            edge.sl,
        slModel: edition.slModel,
        mode: edge.mode,
        unitsSl: edge.unitsSl,
        rng,
        presetRoll: body.serverRoll ? undefined : body.roll,
    });

    const { t: foe } = selfTest(
        target,
        edition,
        rng,
        coolTarget(target),
        undefined,
        { ...COOL_REF, situations: ['resistInfluence'] },
        ctx.participants
    );

    return { skill, own, foe };
}

/** Intimidate in Combat (p169): an action, Intimidate against the target's Cool; a win makes the target fear the actor, rating 1 plus 1 per SL after the first. Hatred is immune to its hated foe (p184); Animosity puts Fellowship tests against its group at Disadvantage (p183). */
export function intimidateMutation(
    ctx: BattleMutationContext,
    body: IntimidateBody
): MutationResult {
    const edition = editionOf(ctx.meta.rules);

    if (edition.psychologyModel !== 'extended')
        throw new BattleRuleError(
            'invalid_target',
            WFRP_ERRORS.MOMENTUM_UNSUPPORTED
        );

    const actor = requireOwnTurnActor(ctx, body.participantId);

    if (
        !canPay(
            actor,
            { kind: 'main', use: 'action:intimidate' },
            ctx.meta.rules
        )
    )
        throw new BattleRuleError('action_used', API_ERRORS.ACTION_USED);

    const target = intimidateTarget(ctx, actor, body);

    const { skill, own, foe } = rollIntimidate(ctx, actor, target, body);

    const won =
        own.sl >= foe.sl &&
        own.outcome !== 'failure' &&
        own.outcome !== 'fumble';

    const rating = Math.max(1, own.sl - foe.sl);

    const frightened =
        won &&
        !isFrenzied(target) &&
        !isPsychImmune(ctx.participants, body.targetId, ctx.meta.rules);

    const used = applyMainActionUsed(
        actor,
        ctx.meta.rules,
        'action:intimidate'
    );

    const round = ctx.scene.round;

    const names = {
        name: actor.basicInfo.name,
        target: target.basicInfo.name,
        sl: own.sl,
        foeSl: foe.sl,
    };

    const line = !won
        ? textRef('wfrpPsychology.log.intimidateLose', names)
        : frightened
          ? textRef('wfrpPsychology.log.intimidateWin', {
                ...names,
                roll: own.roll,
                own: skill.target,
                rating,
            })
          : textRef('wfrpPsychology.log.intimidateNoEffect', names);

    const id = actor.basicInfo.id;

    const participants = ctx.participants.map((p) => {
        if (p.basicInfo.id === id) return used;

        if (!frightened || p.basicInfo.id !== body.targetId) return p;

        const held = psychologyState(p).fear?.[id];

        return withPsychologyState(p, {
            fear: {
                ...psychologyState(p).fear,
                [id]: {
                    rating: Math.max(rating, held?.rating ?? 0),
                    sl: held?.sl ?? 0,
                    round,
                },
            },
        });
    });

    return {
        participants,
        pending: ctx.pending,
        events: [
            battleActionToEvent(
                newBattleAction(
                    actor,
                    'ability',
                    {
                        battleId: ctx.scene.id,
                        round,
                        targets: [
                            participants.find(
                                (p) => p.basicInfo.id === body.targetId
                            )!,
                        ],
                    },
                    { actionDetails: {}, ...logFields(line) }
                )
            ),
        ],
    };
}
