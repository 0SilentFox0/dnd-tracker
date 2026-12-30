import { ACTION_BUDGETS_DEFAULTS } from './defaults';
import type { ActionBudgetsRules } from './schema';

import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

const untouched = (section: ActionBudgetsRules) =>
    jsonEqual({ ...section, mode: ACTION_BUDGETS_DEFAULTS.mode }, ACTION_BUDGETS_DEFAULTS);

/** The section as the campaign's own actions: an untouched one starts from the base's turn */
export function ownFromBase(
    rules: Pick<Ruleset, 'system' | 'actionBudgets'>
): ActionBudgetsRules {
    const section = rules.actionBudgets;

    const base = ruleSystemOf(rules).combat.actionRules;

    if (!base || !untouched(section)) return { ...section, mode: 'own' };

    const { budgets, costs, limits } = base;

    return {
        mode: 'own',
        budgets,
        costs,
        limits,
        recorded: 'keep',
        extraAttacks: 'each',
    };
}
