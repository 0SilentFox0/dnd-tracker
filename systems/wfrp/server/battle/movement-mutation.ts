import { z } from 'zod';

import { skillTarget } from '../../rules/characteristics/derive';
import {
    armourPenaltyFor,
    participantChars,
    participantStats,
} from '../../rules/combat/participant';
import {
    movementSlMod,
    selfModes,
    selfSlMod,
    selfTestMod,
} from '../../rules/conditions/test-mod';
import { editionOf } from '../../rules/edition';
import { asBurdenTier } from '../../rules/equipment/burden';
import { resolvePercentileTest } from '../../rules/percentile';
import { DIFFICULTY_SL } from '../../rules/percentile/difficulty';
import { combatTestEdge } from '../../rules/percentile/test-bonus';
import { wfrpState, withWfrpState } from '../../rules/state';
import { hasTalent } from '../../rules/traits/talents';
import { assertParticipantMomentum, requireOwnTurnActor } from './preamble';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    applyMainActionUsed,
    baseMovement,
    battleActionToEvent,
    type BattleMutationContext,
    BattleRuleError,
    canPay,
    cellDistance,
    cellFeetOf,
    gridOf,
    isActive,
    logFields,
    type MutationResult,
    newBattleAction,
    REJECT,
    textRef,
} from '@/lib/utils/battle/kit';
import { rngOf } from '@/lib/utils/common/rng';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import {
    engagedFoes,
    engagementJournal,
} from '@/systems/wfrp/rules/combat/movement/engagement';
import {
    chargeBand,
    sprintYards,
    strongLegsSl,
    yardsToFeet,
} from '@/systems/wfrp/rules/combat/movement/movement';
import type { BattleParticipant } from '@/types/battle';

export const movementSchema = z.discriminatedUnion('kind', [
    z
        .object({
            kind: z.literal('run'),
            participantId: z.string().min(1),
            serverRoll: z.boolean().optional(),
        })
        .strict(),
    z
        .object({
            kind: z.literal('sprint'),
            participantId: z.string().min(1),
            roll: z.number().int().min(1).max(100).optional(),
            serverRoll: z.boolean().optional(),
        })
        .strict(),
    z
        .object({
            kind: z.literal('charge'),
            participantId: z.string().min(1),
            targetId: z.string().min(1),
            serverRoll: z.boolean().optional(),
        })
        .strict(),
]);

export type MovementBody = z.infer<typeof movementSchema>;

const reject = (message: string) =>
    new BattleRuleError('action_rejected', message);

const withExtraFeet = (
    p: BattleParticipant,
    feet: number
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        extraMovement: (p.battleData.extraMovement ?? 0) + feet,
    },
});

type Actor = BattleMutationContext['participants'][number];

type MoveBody<K extends MovementBody['kind']> = Extract<
    MovementBody,
    { kind: K }
>;

const finishMove = (
    ctx: BattleMutationContext,
    actor: Actor,
    next: BattleParticipant,
    line: ReturnType<typeof textRef>
): MutationResult => ({
    participants: ctx.participants.map((p) =>
        p.basicInfo.id === next.basicInfo.id ? next : p
    ),
    pending: ctx.pending,
    events: [
        battleActionToEvent(
            newBattleAction(
                actor,
                'ability',
                {
                    battleId: ctx.scene.id,
                    round: ctx.scene.round,
                    targets: [next],
                },
                { actionDetails: {}, ...logFields(line) }
            )
        ),
    ],
});

function sprintMove(
    ctx: BattleMutationContext,
    actor: Actor,
    body: MoveBody<'sprint'>
): MutationResult {
    const edition = editionOf(ctx.meta.rules);

    const chars = participantChars(actor);

    const tier = asBurdenTier(participantStats(actor)?.burden);

    const finish = (
        next: BattleParticipant,
        line: ReturnType<typeof textRef>
    ) => finishMove(ctx, actor, next, line);

    if (!canPay(actor, { kind: 'main', use: 'action:sprint' }, ctx.meta.rules))
        throw new BattleRuleError('action_used', API_ERRORS.ACTION_USED);

    if (body.roll === undefined && !body.serverRoll)
        throw reject(REJECT.rollsRequired);

    const skill = skillTarget(chars, 'athletics');

    if (!skill) throw reject(WFRP_ERRORS.MOVE_SKILL_MISSING);

    const edge = combatTestEdge(
        ctx.participants,
        actor,
        { skill: 'athletics', characteristic: 'ag', difficulty: 'average' },
        { map: ctx.meta.map, rules: ctx.meta.rules },
        selfModes(actor, 'test', edition)
    );

    const test = resolvePercentileTest({
        target: skill.target + selfTestMod(actor, 'test', edition),
        slModifier:
            selfSlMod(actor, edition) +
            movementSlMod(actor, edition) +
            armourPenaltyFor(actor, 'athletics') +
            edge.sl +
            DIFFICULTY_SL.average,
        slModel: edition.slModel,
        mode: edge.mode,
        unitsSl: edge.unitsSl,
        rng: rngOf(ctx),
        presetRoll: body.serverRoll ? undefined : body.roll,
    });

    const ok = test.outcome === 'success' || test.outcome === 'critical';

    const used = withWfrpState(
        applyMainActionUsed(actor, ctx.meta.rules, 'action:sprint'),
        {
            moveMode: 'sprint',
        }
    );

    if (!ok)
        return finish(
            used,
            textRef('battleWfrp.log.sprintFailed', {
                name: actor.basicInfo.name,
                sl: test.sl,
            })
        );

    const sl = hasTalent(actor, 'strongLegs')
        ? strongLegsSl(test.sl, test.roll)
        : test.sl;

    const yards = sprintYards(chars, sl, tier);

    return finish(
        withExtraFeet(used, yardsToFeet(yards)),
        textRef('battleWfrp.log.sprintResult', {
            name: actor.basicInfo.name,
            sl,
            yards,
        })
    );
}

function chargeMove(
    ctx: BattleMutationContext,
    actor: Actor,
    body: MoveBody<'charge'>
): MutationResult {
    const { rules } = ctx.meta;

    const chars = participantChars(actor);

    const tier = asBurdenTier(participantStats(actor)?.burden);

    const walkFeet = baseMovement(actor, rules);

    const target = ctx.participants.find(
        (p) => p.basicInfo.id === body.targetId
    );

    if (
        !target ||
        !isActive(target) ||
        target.basicInfo.side === actor.basicInfo.side
    )
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.ABILITY_TARGET_INVALID
        );

    if (!canPay(actor, { kind: 'main', use: 'action:charge' }, rules))
        throw new BattleRuleError('action_used', API_ERRORS.ACTION_USED);

    if (
        engagedFoes(
            actor,
            ctx.participants,
            ctx.meta.map,
            engagementJournal(rules)
        ).length > 0
    )
        throw reject(WFRP_ERRORS.CHARGE_ENGAGED);

    if ((actor.battleData.movementUsed ?? 0) > 0)
        throw reject(WFRP_ERRORS.CHARGE_AFTER_MOVE);

    const from = actor.battleData.position;

    const to = target.battleData.position;

    if (!from || !to) throw reject(WFRP_ERRORS.CHARGE_TOO_FAR);

    const yards = Math.round(
        (cellDistance(from, to, gridOf(ctx.meta.map)) * cellFeetOf(rules)) /
            yardsToFeet(1)
    );

    const band = chargeBand(chars, yards, tier);

    if (band === 'far') throw reject(WFRP_ERRORS.CHARGE_TOO_FAR);

    const charging = withWfrpState(withExtraFeet(actor, walkFeet), {
        moveMode: 'charge',
    });

    const name = actor.basicInfo.name;

    return finishMove(
        ctx,
        actor,
        charging,
        textRef('battleWfrp.log.chargeDeclared', {
            name,
            target: target.basicInfo.name,
        })
    );
}

export function movementMutation(
    ctx: BattleMutationContext,
    body: MovementBody
): MutationResult {
    const { rules } = ctx.meta;

    assertParticipantMomentum(ctx);

    const actor = requireOwnTurnActor(ctx, body.participantId);

    if (wfrpState(actor).moveMode) throw reject(WFRP_ERRORS.MOVE_MODE_CHOSEN);

    if (body.kind === 'sprint') return sprintMove(ctx, actor, body);

    if (body.kind === 'charge') return chargeMove(ctx, actor, body);

    return finishMove(
        ctx,
        actor,
        withWfrpState(withExtraFeet(actor, baseMovement(actor, rules)), {
            moveMode: 'run',
        }),
        textRef('battleWfrp.log.runDeclared', { name: actor.basicInfo.name })
    );
}
