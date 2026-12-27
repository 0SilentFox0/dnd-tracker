import { coreEconomy } from '@/lib/utils/battle/economy/core';
import type {
    ActionCost,
    RuleSystemEconomy,
} from '@/lib/utils/battle/economy/types';
import { endOwnActionStates } from '@/lib/utils/battle/participant/own-action';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export { turnUntouched } from '@/lib/utils/battle/economy/flags';

export const economyOf = (
    _rules: Pick<Ruleset, 'system'>
): RuleSystemEconomy => coreEconomy;

export const canPay = (
    p: BattleParticipant,
    cost: ActionCost,
    rules: Ruleset
): boolean => economyOf(rules).blocker(p, cost, rules) === null;

export function spendOwnAction(
    p: BattleParticipant,
    cost: ActionCost,
    rules: Ruleset
): BattleParticipant {
    return endOwnActionStates(economyOf(rules).spend(p, cost, rules));
}
