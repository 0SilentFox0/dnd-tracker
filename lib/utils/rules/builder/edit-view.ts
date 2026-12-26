import type { Ruleset } from '@/lib/utils/rules/schema';
import { setRule } from '@/lib/utils/rules/sections';

/** The sections as the rules editor compares them: custom conditions are written apart */
export const editViewOf = (rules: Ruleset): Ruleset =>
    setRule(rules, 'conditions.custom', undefined);
