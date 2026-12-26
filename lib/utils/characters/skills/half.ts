import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { HeroClassEntry } from '@/types/characters/hero-classes';

export const halfProficiencyOf = (
    rules: Ruleset,
    classes: readonly HeroClassEntry[]
): boolean => ruleSystemOf(rules).sheet?.halfProficiency?.(classes) ?? false;
