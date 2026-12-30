import { perTurnOf, priceOf } from '@/lib/utils/battle/economy/price';
import type { ActionRules } from '@/lib/utils/battle/economy/rules';

/** How many attacks a turn can buy; 0 when none */
export function attacksOf(actions: ActionRules): number {
    const price = priceOf({ kind: 'main', use: 'attack' }, actions);

    const perTurn = perTurnOf(actions, price.budget);

    const limit = actions.limits.find((l) => l.use === 'attack')?.perTurn;

    return Math.min(limit ?? Infinity, Math.floor(perTurn / price.amount));
}

/** Attacks of a turn against one of the base's own turn; a base without actions of its own counts as 1 */
export const attacksAgainst = (
    own: ActionRules,
    base: ActionRules | null
): number => attacksOf(own) / Math.max(1, base ? attacksOf(base) : 1);
