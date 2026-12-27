import { ACTION_BUDGETS_DEFAULTS, budgetRow } from './defaults';
import type { ActionBudgetsRules } from './schema';

import type { AppMessageKey } from '@/lib/i18n/translate/text-ref';

const threeActions: ActionBudgetsRules = {
    ...ACTION_BUDGETS_DEFAULTS,
    mode: 'own',
    budgets: [budgetRow('main', 0, 3), budgetRow('minor', 2, 1)],
    costs: { move: { budget: 'main', amount: 1 } },
};

export const ACTION_BUDGET_PRESETS: readonly {
    id: 'threeActions' | 'threeActionsBonusMagic';
    label: AppMessageKey;
    rules: ActionBudgetsRules;
}[] = [
    {
        id: 'threeActions',
        label: 'rulesBuilder.actionBudgets.presets.threeActions',
        rules: threeActions,
    },
    {
        id: 'threeActionsBonusMagic',
        label: 'rulesBuilder.actionBudgets.presets.threeActionsBonusMagic',
        rules: {
            ...threeActions,
            costs: {
                ...threeActions.costs,
                spell: { budget: 'minor', amount: 1 },
            },
        },
    },
];
