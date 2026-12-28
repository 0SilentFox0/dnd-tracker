import { budgetEconomyOf } from '@/lib/utils/battle/economy/budget';
import { coreEconomy } from '@/lib/utils/battle/economy/core';
import { turnUntouched as flagsUntouched } from '@/lib/utils/battle/economy/flags';
import {
    type ActionRules,
    actionRulesOf,
} from '@/lib/utils/battle/economy/rules';
import type {
    ActionCost,
    BudgetLeft,
    EconomyBlock,
    RuleSystemEconomy,
} from '@/lib/utils/battle/economy/types';
import { endOwnActionStates } from '@/lib/utils/battle/participant/own-action';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

/** An old battle may lack sections */
type EconomyRules = Pick<Ruleset, 'system'> &
    Partial<Pick<Ruleset, 'actionBudgets'>>;

const bySection = new WeakMap<ActionRules, RuleSystemEconomy>();

export function economyOf(rules: EconomyRules): RuleSystemEconomy {
    const section = actionRulesOf(rules);

    if (!section) return coreEconomy;

    let economy = bySection.get(section);

    if (!economy) {
        economy = budgetEconomyOf(section);
        bySection.set(section, economy);
    }

    return economy;
}

/** Without rules only the flags can be asked */
export const turnUntouched = (
    p: BattleParticipant,
    rules: EconomyRules | undefined
): boolean => (rules ? economyOf(rules).untouched(p) : flagsUntouched(p));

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

export function spendOwnAction(
    p: BattleParticipant,
    cost: ActionCost,
    rules: Ruleset
): BattleParticipant {
    return endOwnActionStates(economyOf(rules).spend(p, cost, rules));
}
