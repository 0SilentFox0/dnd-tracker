import { applyPlanAction, type PlanCtx, type PlanSideEffects } from './actions';
import { conditionsHold } from './conditions';
import { detectEvents, eventMatches, type PlanFrame } from './events';

import { textRef } from '@/lib/i18n/text-ref';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { dmEvent } from '@/lib/utils/battle/store';
import type { BattlePlan } from '@/types/battle-plan';

const planEvent = (
    round: number,
    key: 'planFired' | 'planPending',
    label: string
) =>
    dmEvent(
        round,
        textRef(`battleLog.dm.${key}`, { label }),
        undefined,
        undefined,
        undefined,
        { dmOnly: true }
    );

export function evaluatePlan(
    before: PlanFrame,
    result: MutationResult,
    plan: BattlePlan | null | undefined,
    ctx: PlanCtx
): { result: MutationResult; plan?: BattlePlan; effects: PlanSideEffects } {
    if (!plan || plan.triggers.length === 0) return { result, effects: {} };

    const after: PlanFrame = {
        participants: result.participants,
        round: result.scene?.round ?? ctx.round,
        turnIndex: result.scene?.turnIndex ?? ctx.turnIndex,
    };

    const detected = detectEvents(before, after);

    const fired = { ...plan.state.fired };

    const pending = [...plan.state.pending];

    let current = result;

    let effects: PlanSideEffects = {};

    let changed = false;

    for (const trigger of plan.triggers) {
        if (!trigger.enabled) continue;

        if (!trigger.repeat && (fired[trigger.id] ?? 0) > 0) continue;

        if (!eventMatches(trigger.when, detected, after)) continue;

        if (!conditionsHold(trigger.conditions, after)) continue;

        changed = true;

        fired[trigger.id] = (fired[trigger.id] ?? 0) + 1;

        if (trigger.mode === 'ask') {
            pending.push({
                id: ctx.newId(),
                triggerId: trigger.id,
                firedAt: { round: ctx.round, seq: ctx.seq },
            });

            current = {
                ...current,
                events: [
                    ...current.events,
                    planEvent(ctx.round, 'planPending', trigger.label),
                ],
            };

            continue;
        }

        current = {
            ...current,
            events: [
                ...current.events,
                planEvent(ctx.round, 'planFired', trigger.label),
            ],
        };

        for (const action of trigger.actions) {
            const out = applyPlanAction(current, action, {
                ...ctx,
                round: after.round,
                turnIndex: after.turnIndex,
                map:
                    current.scene?.map !== undefined
                        ? current.scene.map
                        : ctx.map,
            });

            current = out.result;

            effects = { ...effects, ...out.effects };
        }
    }

    if (!changed) return { result, effects: {} };

    return {
        result: current,
        plan: { triggers: plan.triggers, state: { fired, pending } },
        effects,
    };
}
