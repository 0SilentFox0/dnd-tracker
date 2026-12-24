import { applyWfrpConditionTo } from '../conditions/apply';
import { isWfrpConditionKey } from '../conditions/catalog';
import { conditionRulesOf } from '../conditions/condition-rules';
import { conditionLevel } from '../conditions/levels';
import { wfrpResistTest } from '../percentile/resist-test';

import {
    dynamicTextRef,
    movementBudget,
    replaceParticipant,
    textRef,
} from '@/lib/utils/battle/kit';
import type {
    MoveEndCtx,
    TurnHookResult,
} from '@/lib/utils/rules/systems/types';
import { editionOf } from '@/systems/wfrp/rules/edition';

/** A spell condition with a `moveTest` makes the bearer roll after it walks; a failure puts it back where it started with its movement spent */
export function wfrpMoveTest(ctx: MoveEndCtx): TurnHookResult {
    const { mover, start, path } = ctx;

    const idle = { participants: ctx.participants, messages: [] };

    if (!start || path.length === 0) return idle;

    const tests = Object.entries(conditionRulesOf(mover)).flatMap(
        ([key, rule]) =>
            rule?.moveTest && isWfrpConditionKey(key) && conditionLevel(mover, key) > 0
                ? [rule.moveTest]
                : []
    );

    let p = mover;

    const messages: TurnHookResult['messages'] = [];

    for (const mt of tests) {
        const r = wfrpResistTest({
            target: p,
            caster: p,
            participants: ctx.participants,
            test: mt.test,
            difficulty: mt.difficulty,
            castSl: 0,
            rules: ctx.rules,
            map: ctx.map,
            rng: ctx.rng,
        });

        messages.push(...r.lines);

        if (r.passed) continue;

        messages.push(
            textRef('battleWfrp.log.moveTestFailed', { name: p.basicInfo.name })
        );

        p = {
            ...p,
            battleData: {
                ...p.battleData,
                position: start,
                movementUsed: Math.max(
                    p.battleData.movementUsed ?? 0,
                    movementBudget(p, ctx.rules)
                ),
            },
        };

        if (isWfrpConditionKey(mt.onFail.condition)) {
            const applied = applyWfrpConditionTo(p, {
                rng: ctx.rng,
                key: mt.onFail.condition,
                levels: mt.onFail.levels,
                round: ctx.round,
                sourceName: dynamicTextRef(
                    `battleWfrp.conditions.${mt.onFail.condition}.label`
                ),
                edition: editionOf(ctx.rules),
            });

            p = applied.participant;
            messages.push(...applied.messages);
        }

        break;
    }

    if (p === mover) return { participants: ctx.participants, messages };

    return { participants: replaceParticipant(ctx.participants, p), messages };
}
