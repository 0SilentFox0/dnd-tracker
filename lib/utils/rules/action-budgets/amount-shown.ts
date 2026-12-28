import { perTurnOf } from '@/lib/utils/battle/economy/price';
import { actionRulesOf } from '@/lib/utils/battle/economy/rules';
import { MAIN_BUDGET } from '@/lib/utils/rules/action-budgets/ids';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { isInstalled } from '@/lib/utils/rules/systems/lookup';

/** A price in actions means something only where a turn has several; a filled one is never hidden */
export function actionAmountShown(
    rules: Pick<Ruleset, 'system' | 'actionBudgets'> | undefined,
    value: number | undefined
): boolean {
    if (value !== undefined) return true;

    if (!rules?.system || !isInstalled(rules.system)) return false;

    const actions = actionRulesOf(rules);

    return !!actions && perTurnOf(actions, MAIN_BUDGET) > 1;
}
