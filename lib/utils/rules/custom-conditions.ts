import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';

export const customConditionsOf = (
    rules: Ruleset
): NonNullable<Ruleset['conditions']['custom']> =>
    ruleSystemOf(rules).conditionSet.custom?.(rules) ?? [];
