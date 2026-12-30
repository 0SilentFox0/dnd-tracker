import type { Degree } from '@/lib/utils/battle/common/degree';
import { diceSlots } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { PendingCheck } from '@/types/battle/checks';

/** Degree of a rolled check; undefined where the base only passes or fails */
export function checkDegree(
    rules: Ruleset,
    { dice, bonus, atLeast }: Pick<PendingCheck, 'dice' | 'bonus' | 'atLeast'>,
    rolls: readonly number[]
): Degree | undefined {
    const combat = ruleSystemOf(rules).combat;

    if (!combat.degree) return undefined;

    const slots = diceSlots(dice);

    return combat.degree({
        total: rolls.reduce((a, b) => a + b, bonus),
        target: atLeast,
        // a 6 on a d6 is not a natural roll of the system's die
        natural:
            slots.length === 1 && slots[0] === combat.dice
                ? (rolls[0] ?? null)
                : null,
        rules,
    });
}
