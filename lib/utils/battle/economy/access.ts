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
    movementBudget,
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

/** The section of a base whose `moveRest` closes unwalked moves */
const losing = (rules: Ruleset) => {
    const section = actionRulesOf(rules);

    return section?.moveRest === 'lose' ? section : null;
};

/** Cells of the moves bought since the last closing, and those of them walked */
function openMoves(p: BattleParticipant, rules: Ruleset) {
    const closed = p.battleData.closedMoves;

    const uses = p.battleData.actionBudget?.uses?.move ?? 0;

    return {
        uses,
        closedUses: closed?.uses ?? 0,
        cells: baseMovement(p, rules) * (uses - (closed?.uses ?? 0)),
        walked: (p.battleData.movementUsed ?? 0) - (closed?.walkedAt ?? 0),
    };
}

const withClosedMoves = (
    p: BattleParticipant,
    uses: number,
    walkedAt: number
): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, closedMoves: { uses, walkedAt } },
});

/** With no bought cells left to walk, what was walked before this move is not walked on it */
function markPurchase(
    before: BattleParticipant,
    after: BattleParticipant,
    rules: Ruleset
): BattleParticipant {
    if (!losing(rules)) return after;

    // walking buys after the step: what is over the old budget is already on the new move
    const walkedAt = Math.min(
        before.battleData.movementUsed ?? 0,
        movementBudget(before, rules)
    );

    const { uses, cells, walked } = openMoves(
        {
            ...before,
            battleData: { ...before.battleData, movementUsed: walkedAt },
        },
        rules
    );

    return walked < cells || (!uses && !walkedAt)
        ? after
        : withClosedMoves(after, uses, walkedAt);
}

/** A paid act closes the bought cells not walked yet; granted movement stays */
function closeMoves(
    p: BattleParticipant,
    cost: ActionCost,
    rules: Ruleset
): BattleParticipant {
    const section = losing(rules);

    if (!section || priceOf(cost, section).amount <= 0) return p;

    const { uses, closedUses, cells, walked } = openMoves(p, rules);

    if (uses <= closedUses) return p;

    const lost = clamp(cells - walked, 0, remainingMovement(p, rules));

    const closed = withClosedMoves(p, uses, p.battleData.movementUsed ?? 0);

    return lost > 0
        ? {
              ...closed,
              battleData: {
                  ...closed.battleData,
                  extraMovement: (p.battleData.extraMovement ?? 0) - lost,
              },
          }
        : closed;
}

/** `spend` of the economy that also keeps track of the moves bought */
export function spendMove(
    p: BattleParticipant,
    cost: ActionCost,
    rules: Ruleset
): BattleParticipant {
    return markPurchase(p, economyOf(rules).spend(p, cost, rules), rules);
}

export function spendOwnAction(
    p: BattleParticipant,
    cost: ActionCost,
    rules: Ruleset
): BattleParticipant {
    if (cost.use === 'move' && cost.kind !== 'reaction')
        return endOwnActionStates(spendMove(p, cost, rules));

    const spent = economyOf(rules).spend(p, cost, rules);

    return endOwnActionStates(
        cost.kind === 'reaction' ? spent : closeMoves(spent, cost, rules)
    );
}
