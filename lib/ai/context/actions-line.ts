import { actionRulesOf } from '@/lib/utils/battle/economy/rules';
import type { Ruleset } from '@/lib/utils/rules/schema';

/** Absent when the turn is the system's own */
export function actionsPromptLine(rules: Ruleset): string | undefined {
    const actions = actionRulesOf(rules);

    if (!actions || actions !== rules.actionBudgets) return undefined;

    const nameOf = (id: string) =>
        actions.budgets.find((b) => b.id === id)?.name || id;

    const pools = actions.budgets
        .map((b) => `${b.perTurn} ${nameOf(b.id)}`)
        .join(', ');

    const prices = Object.entries(actions.costs).flatMap(([use, cost]) =>
        cost ? [`${use} costs ${cost.amount} ${nameOf(cost.budget)}`] : []
    );

    const limits = actions.limits.map(
        (l) => `${l.use} at most ${l.perTurn} a turn`
    );

    return `Actions per turn in this campaign: ${[pools, ...prices, ...limits].join('; ')}.`;
}
