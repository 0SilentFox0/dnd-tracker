import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

export const canOffHandAttack = (
    p: BattleParticipant,
    rules: Ruleset
): boolean => !!ruleSystemOf(rules).combat.secondaryAttack?.ready(p);

export { spendAttack } from './attacks-left';
