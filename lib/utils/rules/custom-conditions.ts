import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';

export const customConditionsOf = (
    rules: Ruleset
): NonNullable<Ruleset['conditions']['custom']> =>
    ruleSystemOf(rules).conditionSet.custom?.(rules) ?? [];

/** As stored, also for a base that does not offer them */
export const storedCustomConditions = ({
    conditions,
}: Ruleset): NonNullable<Ruleset['conditions']['custom']> =>
    conditions.custom ?? [];

export const withCustomConditions = (
    rules: Ruleset,
    custom: Ruleset['conditions']['custom']
): Ruleset => {
    const { conditions } = rules;

    return { ...rules, conditions: { ...conditions, custom } };
};
