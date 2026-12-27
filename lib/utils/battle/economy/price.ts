import type { ActionRules } from '@/lib/utils/battle/economy/rules';
import type { ActionCost, ActionUse } from '@/lib/utils/battle/economy/types';
import {
    MAIN_BUDGET,
    MINOR_BUDGET,
} from '@/lib/utils/rules/action-budgets/ids';

export const perTurnOf = (rules: ActionRules, id: string): number =>
    rules.budgets.find((b) => b.id === id)?.perTurn ?? 0;

/** A bonus action the content wrote down; for gear and the off hand the bonus action is the base's own price */
const isRecordedBonus = ({ kind, use }: ActionCost): boolean =>
    kind === 'minor' && use !== 'gear' && use !== 'secondAttack';

const rowOf = (use: ActionUse | undefined, rules: ActionRules) =>
    use &&
    (rules.costs[use] ?? (use === 'item' ? rules.costs.ability : undefined));

/** What a main or minor cost takes; reactions are never priced */
export function priceOf(
    cost: ActionCost,
    rules: ActionRules
): { budget: string; amount: number } {
    const recorded = cost.kind === 'minor' ? MINOR_BUDGET : MAIN_BUDGET;

    const base = { budget: recorded, amount: 1 };

    const price =
        cost.amount !== undefined
            ? { budget: recorded, amount: cost.amount }
            : isRecordedBonus(cost) && rules.recorded === 'keep'
              ? base
              : (rowOf(cost.use, rules) ?? base);

    const perTurn = perTurnOf(rules, price.budget);

    // a budget with nothing per turn refuses the price, it never makes it free
    return {
        budget: price.budget,
        amount: perTurn > 0 ? Math.min(price.amount, perTurn) : price.amount,
    };
}
