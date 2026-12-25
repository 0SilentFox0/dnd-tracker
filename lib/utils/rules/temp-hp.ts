import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

export const hasTempHp = (rules: { system: SystemSelection }): boolean =>
    ruleSystemOf(rules).resources?.tempHp !== false;
