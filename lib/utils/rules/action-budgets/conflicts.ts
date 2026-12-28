import { MINOR_BUDGET } from './ids';
import type { ActionBudgetsRules } from './schema';

import { attacksOf } from '@/lib/utils/battle/balance/attacks-per-turn';
import { perTurnOf, priceOf } from '@/lib/utils/battle/economy/price';
import type { ActionUse } from '@/lib/utils/battle/economy/types';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ActionFacts } from '@/types/campaign/campaigns';

export interface BudgetConflict {
    code:
        | 'overBudget'
        | 'emptyPool'
        | 'limitUnreachable'
        | 'grantTooSmall'
        | 'manySwings'
        | 'xpNotScaled'
        | 'bonusOff'
        | 'dashDearer';
}

/** Acts the content may write down as a bonus action of its own */
const RECORDED: ReadonlySet<ActionUse> = new Set([
    'spell',
    'ability',
    'item',
    'control',
]);

const priceIn = (use: ActionUse, section: ActionBudgetsRules) =>
    priceOf({ kind: 'main', use }, section);

function reachable(use: ActionUse, section: ActionBudgetsRules): number {
    // without a row moving costs no action at all
    if (use === 'move' && !section.costs.move) return Infinity;

    const { budget, amount } = priceIn(use, section);

    if (amount === 0) return Infinity;

    const bonus =
        section.recorded === 'keep' && RECORDED.has(use)
            ? perTurnOf(section, MINOR_BUDGET)
            : 0;

    return Math.floor(perTurnOf(section, budget) / amount) + bonus;
}

/** Warnings only: none of them stops the save */
export function actionBudgetConflicts(
    rules: Pick<Ruleset, 'actionBudgets' | 'encounters'>,
    facts: ActionFacts
): BudgetConflict[] {
    const section = rules.actionBudgets;

    if (section.mode !== 'own') return [];

    const costs = Object.values(section.costs).flatMap((c) =>
        c ? [{ amount: c.amount, perTurn: perTurnOf(section, c.budget) }] : []
    );

    const found: Record<BudgetConflict['code'], boolean> = {
        overBudget: costs.some(
            ({ amount, perTurn }) => perTurn > 0 && amount > perTurn
        ),
        emptyPool: costs.some(
            ({ amount, perTurn }) => perTurn === 0 && amount > 0
        ),
        limitUnreachable: section.limits.some(
            (l) => l.perTurn > reachable(l.use, section)
        ),
        grantTooSmall:
            facts.extraActions && priceIn('attack', section).amount > 1,
        manySwings: facts.multiattack && attacksOf(section) > 1,
        xpNotScaled: rules.encounters.balance === 'xp',
        bonusOff:
            facts.bonusContent &&
            section.recorded === 'keep' &&
            perTurnOf(section, MINOR_BUDGET) === 0,
        dashDearer:
            !!section.costs.move &&
            priceIn('action:dash', section).amount >
                priceIn('move', section).amount,
    };

    return (Object.keys(found) as BudgetConflict['code'][])
        .filter((code) => found[code])
        .map((code) => ({ code }));
}
