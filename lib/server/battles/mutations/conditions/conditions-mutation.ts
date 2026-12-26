import { z } from 'zod';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CONDITION_LIMITS } from '@/lib/constants/battle';
import { dynamicTextRef, textRef } from '@/lib/i18n/translate/text-ref';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { CustomConditionKeySchema } from '@/lib/utils/abilities/schema';
import {
    CONDITION_KEY_RE,
    isCustomConditionKey,
} from '@/lib/utils/abilities/schema/kinds';
import { effectName } from '@/lib/utils/battle/common/terms';
import {
    PERMANENT_ROUNDS,
    removeStandardCondition,
} from '@/lib/utils/battle/conditions';
import { lineText } from '@/lib/utils/battle/log/lines';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleRuleError, dmEvent } from '@/lib/utils/battle/store';
import { rngOf } from '@/lib/utils/common/rng';
import { hasSaves } from '@/lib/utils/rules/saves';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

const ConditionKeySchema = z.union([
    z.string().regex(CONDITION_KEY_RE),
    CustomConditionKeySchema,
]);

export const battleConditionsSchema = z.discriminatedUnion('action', [
    z.object({
        action: z.literal('apply'),
        participantId: z.string().min(1),
        condition: ConditionKeySchema,
        rounds: z.number().int().min(1).max(CONDITION_LIMITS.rounds).optional(),
        levels: z.number().int().min(1).max(CONDITION_LIMITS.levels).optional(),
        sourceId: z.string().min(1).optional(),
        saveEnds: z
            .object({
                ability: z.enum(ABILITY_KEYS),
                dc: z.number().int().min(1).max(CONDITION_LIMITS.dc),
            })
            .optional(),
    }),
    z.object({
        action: z.literal('remove'),
        participantId: z.string().min(1),
        condition: ConditionKeySchema,
    }),
]);

export type BattleConditionsBody = z.infer<typeof battleConditionsSchema>;

function sourceFor(
    ps: BattleParticipant[],
    body: Extract<BattleConditionsBody, { action: 'apply' }>
) {
    if (!body.sourceId) return undefined;

    const p = findParticipant(ps, body.sourceId);

    if (!p)
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.MEMBER_NOT_FOUND
        );

    return { participantId: p.basicInfo.id, name: p.basicInfo.name };
}

export function battleConditionsMutation(
    ctx: BattleMutationContext,
    body: BattleConditionsBody
): MutationResult {
    const target = findParticipant(ctx.participants, body.participantId);

    if (!target)
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.MEMBER_NOT_FOUND
        );

    const round = ctx.scene.round;

    const { conditionSet } = ruleSystemOf(ctx.meta.rules);

    if (
        body.action === 'apply' &&
        !isCustomConditionKey(body.condition) &&
        !conditionSet.keys.includes(body.condition)
    )
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.CONDITION_UNKNOWN
        );

    if (body.action === 'apply' && body.saveEnds && !hasSaves(ctx.meta.rules))
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.SAVES_UNSUPPORTED
        );

    const targets = [
        {
            participantId: target.basicInfo.id,
            participantName: target.basicInfo.name,
        },
    ];

    if (body.action === 'apply') {
        const result = conditionSet.apply(
            ctx.participants,
            body.participantId,
            {
                key: body.condition,
                rounds: body.rounds ?? PERMANENT_ROUNDS,
                permanent: !body.rounds,
                levels: body.levels,
                saveEnds: body.saveEnds,
                source: sourceFor(ctx.participants, body),
                sourceName: textRef('battleLog.dm.name'),
                timedKey: `dm:${body.condition}@${round}${body.sourceId ? `:${body.sourceId}` : ''}`,
                round,
                rules: ctx.meta.rules,
                rng: rngOf(ctx),
            }
        );

        if (result.blocked)
            throw new BattleRuleError(
                'invalid_target',
                API_ERRORS.CONDITION_IMMUNE,
                { name: target.basicInfo.name }
            );

        return {
            participants: result.participants,
            pending: ctx.pending,
            events: [dmEvent(round, lineText(result.messages, '; '), targets)],
        };
    }

    const { participants, removed } = removeStandardCondition(
        ctx.participants,
        body.participantId,
        body.condition
    );

    if (removed.length === 0)
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.CONDITION_ABSENT,
            { name: target.basicInfo.name }
        );

    return {
        participants,
        pending: ctx.pending,
        events: [
            dmEvent(
                round,
                textRef('battleLog.dm.conditionRemoved', {
                    target: target.basicInfo.name,
                    condition:
                        conditionSet.logKey && conditionSet.keys.includes(body.condition)
                            ? dynamicTextRef(conditionSet.logKey(body.condition))
                            : effectName(removed[0]),
                }),
                targets
            ),
        ],
    };
}
