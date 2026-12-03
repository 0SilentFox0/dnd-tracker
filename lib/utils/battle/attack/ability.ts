import { defaultAttackAbility } from './default-ability';

import { type AbilityKey, isAbilityKey } from '@/lib/constants/abilities';
import { abilityKeyModifier } from '@/lib/utils/common/calculations';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AttackAbilityResult } from '@/lib/utils/rules/systems/types';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

type SystemRules = Pick<Ruleset, 'system'>;

const overriddenAbility = (
    p: BattleParticipant,
    key: string
): AttackAbilityResult | null => {
    if (!isAbilityKey(key)) return null;

    const mod = abilityKeyModifier(p.abilities, key);

    return { key, roll: mod, damage: mod };
};

export const attackAbilityOf = (
    rules: SystemRules,
    p: BattleParticipant,
    attack: BattleAttack,
    participants: BattleParticipant[] = [p]
): AttackAbilityResult =>
    (attack.abilityOverride && overriddenAbility(p, attack.abilityOverride)) ||
    ruleSystemOf(rules).combat.attackAbility?.(p, attack, participants) ||
    defaultAttackAbility(p, attack);

export const attackAbilityFor = (
    p: BattleParticipant,
    attack: BattleAttack,
    rules: SystemRules
): AbilityKey => attackAbilityOf(rules, p, attack).key;

export const attackRollModifier = (
    p: BattleParticipant,
    attack: BattleAttack,
    rules: SystemRules
): number => attackAbilityOf(rules, p, attack).roll;

export const attackDamageModifier = (
    p: BattleParticipant,
    attack: BattleAttack,
    rules: SystemRules,
    participants: BattleParticipant[] = [p]
): number => attackAbilityOf(rules, p, attack, participants).damage;
