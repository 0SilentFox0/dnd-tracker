import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

export const hasSaves = (rules: { system: SystemSelection }): boolean =>
    ruleSystemOf(rules).combat.saves !== undefined;

export const hasDegrees = (rules: { system: SystemSelection }): boolean =>
    ruleSystemOf(rules).combat.degree !== undefined;
