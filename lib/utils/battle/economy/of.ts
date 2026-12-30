import { budgetEconomyOf } from '@/lib/utils/battle/economy/budget';
import { coreEconomy } from '@/lib/utils/battle/economy/core';
import { turnUntouched as flagsUntouched } from '@/lib/utils/battle/economy/flags';
import {
    type ActionRules,
    actionRulesOf,
} from '@/lib/utils/battle/economy/rules';
import type { RuleSystemEconomy } from '@/lib/utils/battle/economy/types';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

// Apart from `access`: ability conditions ask here, and spending there reaches back to them

/** An old battle may lack sections */
export type EconomyRules = Pick<Ruleset, 'system'> &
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
