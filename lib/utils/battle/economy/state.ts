import { perTurnOf } from '@/lib/utils/battle/economy/price';
import type { ActionRules } from '@/lib/utils/battle/economy/rules';
import {
    MAIN_BUDGET,
    MINOR_BUDGET,
} from '@/lib/utils/rules/action-budgets/ids';
import type { BattleParticipant } from '@/types/battle';
import type { ActionBudgetState } from '@/types/battle/participant-state';

export const totalOf = (
    state: ActionBudgetState | undefined,
    id: string,
    rules: ActionRules
): number => perTurnOf(rules, id) + (state?.extra?.[id] ?? 0);

export const leftOf = (
    state: ActionBudgetState | undefined,
    id: string,
    rules: ActionRules
): number =>
    Math.max(0, totalOf(state, id, rules) - (state?.spent?.[id] ?? 0));

/** `record[key] + delta`, the other keys as they are */
export const bump = (
    record: Record<string, number> | undefined,
    key: string,
    delta: number
): Record<string, number> => ({
    ...record,
    [key]: (record?.[key] ?? 0) + delta,
});

function compact(state: ActionBudgetState): ActionBudgetState | undefined {
    const parts = Object.entries(state).flatMap(([name, record]) => {
        const kept = Object.entries(record ?? {}).filter(([, n]) => n !== 0);

        return kept.length ? [[name, Object.fromEntries(kept)]] : [];
    });

    return parts.length ? Object.fromEntries(parts) : undefined;
}

export function withoutBudget(
    data: BattleParticipant['battleData']
): BattleParticipant['battleData'] {
    const { actionBudget: _actionBudget, ...rest } = data;

    void _actionBudget;

    return rest;
}

/** The only writer of the budget, and of the action flags derived from it */
export function withBudget(
    p: BattleParticipant,
    next: ActionBudgetState | undefined,
    rules: ActionRules
): BattleParticipant {
    const state = next && compact(next);

    const data = withoutBudget(p.battleData);

    return {
        ...p,
        battleData: state ? { ...data, actionBudget: state } : data,
        actionFlags: {
            ...p.actionFlags,
            hasUsedAction: leftOf(state, MAIN_BUDGET, rules) === 0,
            hasUsedBonusAction: leftOf(state, MINOR_BUDGET, rules) === 0,
        },
    };
}
