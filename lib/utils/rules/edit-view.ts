import type { Ruleset } from '@/lib/utils/rules/schema';

/** The sections as the rules editor compares them: custom conditions are written apart */
export const editViewOf = (rules: Ruleset): Ruleset => ({
    ...rules,
    conditions: { ...rules.conditions, custom: undefined },
});
