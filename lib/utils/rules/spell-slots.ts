import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

export const hasSpellSlots = (rules: { system: SystemSelection }): boolean =>
    ruleSystemOf(rules).magic.resource !== undefined;
