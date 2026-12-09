import { editionOf } from '../edition';
import { conditionRulesOf, withConditionRule } from '../magic/condition-rules';
import { wfrpResistTest } from '../magic/resist-test';
import {
    mergePending,
    type WfrpConditionRule,
} from '../magic/spell-state';
import { wfrpState, withWfrpState } from '../state';
import { applyWfrpConditionTo } from './apply';
import { isWfrpConditionKey } from './catalog';
import { conditionLevel } from './levels';

import {
    dynamicTextRef,
    findParticipant,
    isActive,
    replaceParticipant,
    textRef,
} from '@/lib/utils/battle/kit';
import type {
    TurnHookResult,
    TurnSubjectCtx,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const label = (key: string) => dynamicTextRef(`battleWfrp.conditions.${key}.label`);

/** `then` follows a condition that ran out of rounds; one removed by a test, a cure or an erased rule never reaches it */
function followUp(
    p: BattleParticipant,
    rule: WfrpConditionRule,
    ctx: TurnSubjectCtx,
    messages: LogLine[]
): BattleParticipant {
    const then = rule.then;

    if (
        !then ||
        !isWfrpConditionKey(then.condition) ||
        rule.untilRound === undefined ||
        ctx.round < rule.untilRound
    )
        return p;

    const applied = applyWfrpConditionTo(p, {
        rng: ctx.rng,
        key: then.condition,
        levels: then.levels,
        round: ctx.round,
        ...(then.rounds !== undefined && { rounds: then.rounds }),
        sourceName: label(then.condition),
        edition: editionOf(ctx.rules),
    });

    messages.push(...applied.messages);

    return applied.participant;
}

function runRoundTest(
    p: BattleParticipant,
    rule: WfrpConditionRule,
    ctx: TurnSubjectCtx,
    messages: LogLine[]
): { participant: BattleParticipant; loseTurn: boolean } {
    const test = rule.roundTest;

    if (!test) return { participant: p, loseTurn: false };

    const r = wfrpResistTest({
        target: p,
        caster: p,
        participants: ctx.participants,
        test: test.test,
        difficulty: test.difficulty,
        castSl: 0,
        rules: ctx.rules,
        map: ctx.map,
        rng: ctx.rng,
    });

    messages.push(...r.lines);

    if (r.passed) return { participant: p, loseTurn: false };

    if (test.onFail === 'loseTurn') {
        messages.push(textRef('battleWfrp.log.roundTestSkip', { name: p.basicInfo.name }));

        return { participant: p, loseTurn: true };
    }

    if ('pending' in test.onFail)
        return {
            participant: withWfrpState(p, {
                pending: mergePending(wfrpState(p).pending ?? {}, {
                    corruption: test.onFail.pending,
                }),
            }),
            loseTurn: false,
        };

    const { condition, levels } = test.onFail;

    if (!isWfrpConditionKey(condition))
        return { participant: p, loseTurn: false };

    const applied = applyWfrpConditionTo(p, {
        rng: ctx.rng,
        key: condition,
        levels,
        round: ctx.round,
        sourceName: label(condition),
        edition: editionOf(ctx.rules),
    });

    messages.push(...applied.messages);

    return { participant: applied.participant, loseTurn: false };
}

function run(
    ctx: TurnSubjectCtx,
    at: 'roundStart' | 'roundEnd'
): TurnHookResult {
    const start = findParticipant(ctx.participants, ctx.id);

    const idle = { participants: ctx.participants, messages: [] };

    if (!start || !isActive(start)) return idle;

    const messages: LogLine[] = [];

    let p = start;

    let skip = false;

    for (const [key, rule] of Object.entries(conditionRulesOf(start))) {
        if (!rule) continue;

        if (!isWfrpConditionKey(key) || conditionLevel(p, key) === 0) {
            if (at === 'roundStart') {
                p = followUp(p, rule, ctx, messages);
                p = withConditionRule(p, key, undefined);
            }

            continue;
        }

        if (rule.roundTest?.at !== at) continue;

        const r = runRoundTest(p, rule, ctx, messages);

        p = r.participant;
        skip ||= r.loseTurn;
    }

    if (p === start && messages.length === 0) return idle;

    return {
        participants: replaceParticipant(ctx.participants, p),
        messages,
        ...(skip && { skipTurn: true as const }),
    };
}

export const wfrpSpellRulesTurnStart = (ctx: TurnSubjectCtx) =>
    run(ctx, 'roundStart');

export const wfrpSpellRulesTurnEnd = (ctx: TurnSubjectCtx) =>
    run(ctx, 'roundEnd');
