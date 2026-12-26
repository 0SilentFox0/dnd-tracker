import type { Ruleset } from '@/lib/utils/rules/schema';

/** For the difficulty of an encounter, which does not count campaign mechanics */
export const withoutMechanics = (rules: Ruleset): Ruleset =>
    rules.customMechanics.list.length === 0
        ? rules
        : { ...rules, customMechanics: { list: [] } };
