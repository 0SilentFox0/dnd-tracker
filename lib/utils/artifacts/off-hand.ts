import { classesEnabled } from '@/lib/utils/characters/classes/classes-enabled';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SecondHandItem } from '@/lib/utils/rules/systems/types';

/** Whether an item that is not a shield may take the shield cell, by the second attack of the composition. Zod-free on purpose: the profile entry chunk uses it. */
export const fitsSecondHand = (
    item: SecondHandItem,
    rules: Ruleset | null | undefined
): boolean =>
    !!rules &&
    classesEnabled(rules) &&
    (ruleSystemOf(rules).combat.secondaryAttack?.fits?.(item) ?? false);
