import type { ActionBudgetsRules } from './schema';

import { WORLD_SESSION_COLORS } from '@/lib/constants/campaign/world';

export const budgetRow = (id: string, color: number, perTurn: number) => ({
    id,
    name: '',
    color: WORLD_SESSION_COLORS[color],
    perTurn,
});

export const ACTION_BUDGETS_DEFAULTS: ActionBudgetsRules = {
    mode: 'system',
    budgets: [budgetRow('main', 0, 1), budgetRow('minor', 2, 1)],
    costs: {},
    limits: [],
    recorded: 'keep',
    extraAttacks: 'each',
};
