import { z } from 'zod';

import { engagedFoes, engagementJournal } from '../../rules/combat/engagement';
import { conditionRuleOf } from '../../rules/conditions/condition-rules';
import { attemptWfrpConditionEnd } from '../../rules/conditions/end-test';
import { editionOf } from '../../rules/edition';
import { wfrpState, withWfrpState } from '../../rules/state';
import { requireOwnTurnActor } from './preamble';

import { newBattleAction } from '@/lib/utils/battle/common/new-action';
import {
    battleActionToEvent,
    type BattleMutationContext,
    BattleRuleError,
    lineText,
    logFields,
    type MutationResult,
    REJECT,
} from '@/lib/utils/battle/kit';
import { rngOf } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';

export const conditionTestSchema = z
    .object({
        participantId: z.string().min(1),
        condition: z.string().min(1).max(40),
        roll: z.number().int().min(1).max(100).optional(),
        serverRoll: z.boolean().optional(),
        power: z.string().min(1).max(120).optional(),
    })
    .refine((d) => d.roll !== undefined || d.serverRoll === true, {
        message: REJECT.rollsRequired,
        path: ['roll'],
    });

export type ConditionTestBody = z.infer<typeof conditionTestSchema>;

const unavailable = () =>
    new BattleRuleError(
        'action_rejected',
        WFRP_ERRORS.CONDITION_TEST_UNAVAILABLE
    );

export function conditionTestMutation(
    ctx: BattleMutationContext,
    body: ConditionTestBody
): MutationResult {
    const conditions = ruleSystemOf(ctx.meta.rules).conditions;

    if (!conditions)
        throw new BattleRuleError(
            'invalid_target',
            WFRP_ERRORS.CONDITION_UNSUPPORTED
        );

    const actor = requireOwnTurnActor(
        ctx,
        body.participantId,
        WFRP_ERRORS.CONDITION_TEST_UNAVAILABLE
    );

    const info = conditions.catalog.find((c) => c.key === body.condition);

    if (
        !info ||
        (info.endTest === null && !conditionRuleOf(actor, body.condition)?.endTest) ||
        !conditions.list(actor).some((c) => c.key === body.condition) ||
        (wfrpState(actor).conditionTests ?? []).includes(body.condition)
    )
        throw unavailable();

    if (
        body.condition === 'broken' &&
        editionOf(ctx.meta.rules).momentumModel === 'participant' &&
        engagedFoes(
            actor,
            ctx.participants,
            ctx.meta.map,
            engagementJournal(ctx.meta.rules)
        ).length > 0
    )
        throw new BattleRuleError(
            'action_rejected',
            WFRP_ERRORS.CONDITION_TEST_ENGAGED
        );

    const round = ctx.scene.round;

    const r = attemptWfrpConditionEnd(
        ctx.participants,
        actor.basicInfo.id,
        body.condition,
        {
            round,
            rng: rngOf(ctx),
            rules: ctx.meta.rules,
            presetRoll: body.serverRoll ? undefined : body.roll,
            power: body.power,
        }
    );

    if (body.power && !r.powerSpent)
        throw new BattleRuleError(
            'action_rejected',
            (wfrpState(actor).sessionUsed ?? []).includes(body.power)
                ? WFRP_ERRORS.POWER_USED
                : WFRP_ERRORS.POWER_UNAVAILABLE
        );

    const participants = r.participants.map((p) =>
        p.basicInfo.id === actor.basicInfo.id
            ? withWfrpState(p, {
                  conditionTests: [
                      ...(wfrpState(actor).conditionTests ?? []),
                      body.condition,
                  ],
                  ...(r.powerSpent
                      ? {
                            sessionUsed: [
                                ...(wfrpState(actor).sessionUsed ?? []),
                                r.powerSpent,
                            ],
                        }
                      : {}),
              })
            : p
    );

    const updated =
        participants.find((p) => p.basicInfo.id === actor.basicInfo.id) ??
        actor;

    const action = newBattleAction(
        actor,
        'ability',
        { battleId: ctx.scene.id, round, targets: [updated] },
        { actionDetails: {}, ...logFields(lineText(r.messages, '; ')) }
    );

    return {
        participants,
        pending: ctx.pending,
        events: [battleActionToEvent(action)],
    };
}
