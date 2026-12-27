import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/translate/text-ref';
import type {
    ActionCost,
    EconomyBlock,
} from '@/lib/utils/battle/economy/types';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { TextRef } from '@/types/text';

/** What to say when an act cannot be paid; `spent` is the text the act had before budgets */
export function economyRefusal(
    block: EconomyBlock,
    spent: string | TextRef,
    cost: ActionCost,
    rules: Ruleset
): string | TextRef {
    if (block.code === 'short')
        return textRef(API_ERRORS.NOT_ENOUGH_ACTIONS, {
            need: block.need ?? 0,
            left: block.left ?? 0,
        });

    if (block.code !== 'limit') return spent;

    const label = ruleSystemOf(rules).combat.actionUses?.find(
        (u) => u.use === cost.use
    )?.label;

    return textRef(API_ERRORS.ACTION_LIMIT, {
        use: label ? textRef(label) : (cost.use ?? ''),
    });
}
