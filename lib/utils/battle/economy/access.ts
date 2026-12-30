import {
    economyOf,
    type EconomyRules,
    turnUntouched,
} from '@/lib/utils/battle/economy/of';
import { priceOf } from '@/lib/utils/battle/economy/price';
import { actionRulesOf } from '@/lib/utils/battle/economy/rules';
import type {
    ActionCost,
    BudgetLeft,
    EconomyBlock,
} from '@/lib/utils/battle/economy/types';
import {
    baseMovement,
    remainingMovement,
} from '@/lib/utils/battle/grid/movement/movement-budget';
import { endOwnActionStates } from '@/lib/utils/battle/participant/own-action';
import { clamp } from '@/lib/utils/common/clamp';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export { economyOf, turnUntouched };

export const budgetsLeft = (
    p: BattleParticipant,
    rules: EconomyRules
): BudgetLeft[] => economyOf(rules).budgets(p);

export const blockOf = (
    p: BattleParticipant,
    cost: ActionCost,
    rules: Ruleset
): EconomyBlock | null => economyOf(rules).blocker(p, cost, rules);

export const canPay = (
    p: BattleParticipant,
    cost: ActionCost,
    rules: Ruleset
): boolean => blockOf(p, cost, rules) === null;

/** Under the base's `moveRest: 'lose'` a paid act closes the bought cells not walked yet */
function closeMoves(
    p: BattleParticipant,
    cost: ActionCost,
    rules: Ruleset
): BattleParticipant {
    if (cost.kind === 'reaction' || cost.use === 'move') return p;

    const section = actionRulesOf(rules);

    if (section?.moveRest !== 'lose' || priceOf(cost, section).amount <= 0)
        return p;

    const bought =
        baseMovement(p, rules) * (p.battleData.actionBudget?.uses?.move ?? 0);

    // bought cells are walked first, granted ones after
    const closed = p.battleData.movementClosed ?? 0;

    const lost = clamp(
        bought - closed - (p.battleData.movementUsed ?? 0),
        0,
        remainingMovement(p, rules)
    );

    // granted movement stays, so `movementUsed` keeps telling the cells walked
    return lost > 0
        ? {
              ...p,
              battleData: {
                  ...p.battleData,
                  extraMovement: (p.battleData.extraMovement ?? 0) - lost,
                  movementClosed: closed + lost,
              },
          }
        : p;
}

export function spendOwnAction(
    p: BattleParticipant,
    cost: ActionCost,
    rules: Ruleset
): BattleParticipant {
    const spent = economyOf(rules).spend(p, cost, rules);

    return endOwnActionStates(closeMoves(spent, cost, rules));
}
