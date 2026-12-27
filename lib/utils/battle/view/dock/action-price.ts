import { textRef } from '@/lib/i18n/translate/text-ref';
import { blockOf, canPay } from '@/lib/utils/battle/economy/access';
import { costOfSpell } from '@/lib/utils/battle/economy/costs';
import { priceOf } from '@/lib/utils/battle/economy/price';
import { economyRefusal } from '@/lib/utils/battle/economy/refusal';
import { actionRulesOf } from '@/lib/utils/battle/economy/rules';
import type { ActionCost } from '@/lib/utils/battle/economy/types';
import {
    MAIN_BUDGET,
    MINOR_BUDGET,
} from '@/lib/utils/rules/action-budgets/ids';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

/** "2 actions"; nothing for one unit of the act's own budget, for a reaction and for the system's own turn */
export function actionPriceText(
    cost: ActionCost,
    rules: Ruleset
): LogLine | undefined {
    const section = actionRulesOf(rules);

    if (!section || cost.kind === 'reaction') return undefined;

    const { budget, amount } = priceOf(cost, section);

    const usual = cost.kind === 'main' ? MAIN_BUDGET : MINOR_BUDGET;

    if (amount === 1 && budget === usual) return undefined;

    if (budget === MAIN_BUDGET)
        return textRef('battle.dock.price', { n: amount });

    const name = section.budgets.find((b) => b.id === budget)?.name;

    return textRef('battle.dock.priceOf', {
        name:
            name ||
            (budget === MINOR_BUDGET
                ? textRef('battle.dock.bonus')
                : budget),
        n: amount,
    });
}

/** Why none of the costs can be paid, when "already spent" would not say it */
export function shortReason(
    p: BattleParticipant,
    costs: ActionCost[],
    rules: Ruleset
): LogLine | undefined {
    if (costs.some((c) => canPay(p, c, rules))) return undefined;

    for (const cost of costs) {
        const block = blockOf(p, cost, rules);

        if (block && block.code !== 'spent')
            return economyRefusal(block, '', cost, rules) || undefined;
    }

    return undefined;
}

export function spellActionNotes(
    p: BattleParticipant,
    spell: Parameters<typeof costOfSpell>[0],
    rules: Ruleset
): { price?: LogLine; reason?: LogLine } {
    const cost = costOfSpell(spell);

    return {
        price: actionPriceText(cost, rules),
        reason: shortReason(p, [cost], rules),
    };
}
