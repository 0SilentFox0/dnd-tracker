import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';

export { storedCustomConditions } from '@/lib/utils/rules/stored-conditions';

export const customConditionsOf = (
    rules: Ruleset
): NonNullable<Ruleset['conditions']['custom']> =>
    ruleSystemOf(rules).conditionSet.custom?.(rules) ?? [];

export const withCustomConditions = (
    rules: Ruleset,
    custom: Ruleset['conditions']['custom']
): Ruleset => {
    const { conditions } = rules;

    return { ...rules, conditions: { ...conditions, custom } };
};
