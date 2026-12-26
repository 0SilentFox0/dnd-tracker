import type { Ruleset } from '@/lib/utils/rules/schema';

/** For what campaign mechanics must not reach: encounter difficulty and summoned objects */
export const withoutMechanics = (rules: Ruleset): Ruleset =>
    rules.customMechanics.list.length === 0
        ? rules
        : { ...rules, customMechanics: { list: [] } };
