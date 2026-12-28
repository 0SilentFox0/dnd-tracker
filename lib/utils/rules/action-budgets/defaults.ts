import { MINOR_BUDGET } from './ids';
import type { ActionBudgetsRules } from './schema';

import { WORLD_SESSION_COLORS } from '@/lib/constants/campaign/world';

export const budgetRow = (id: string, color: number, perTurn: number) => ({
    id,
    name: '',
    color: WORLD_SESSION_COLORS[color],
    perTurn,
});

/** A removed bonus budget comes back first: content and keys find it by its id */
export function nextBudget(budgets: ActionBudgetsRules['budgets']) {
    if (!budgets.some((b) => b.id === MINOR_BUDGET))
        return budgetRow(MINOR_BUDGET, 2, 1);

    let n = budgets.length + 1;

    while (budgets.some((b) => b.id === `budget${n}`)) n++;

    return budgetRow(`budget${n}`, budgets.length, 1);
}

export const ACTION_BUDGETS_DEFAULTS: ActionBudgetsRules = {
    mode: 'system',
    budgets: [budgetRow('main', 0, 1), budgetRow('minor', 2, 1)],
    costs: {},
    limits: [],
    recorded: 'keep',
    extraAttacks: 'each',
};
