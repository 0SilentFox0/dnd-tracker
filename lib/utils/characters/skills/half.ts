import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { ResolvedClassEntry } from '@/types/classes';

export const halfProficiencyOf = (
    rules: Ruleset,
    classes: readonly ResolvedClassEntry[]
): boolean => ruleSystemOf(rules).sheet?.halfProficiency?.(classes) ?? false;
