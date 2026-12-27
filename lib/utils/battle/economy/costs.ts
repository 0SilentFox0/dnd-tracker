import { actionEconomyOf } from '@/lib/utils/battle/actions/access';
import type { ActionCost } from '@/lib/utils/battle/economy/types';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';

// One builder per kind of act: the check and the payment must get the same object

export const ATTACK_COST: ActionCost = { kind: 'main', use: 'attack' };

export const GEAR_COST: ActionCost = { kind: 'minor', use: 'gear' };

export const costOfSpell = (spell: {
    cost?: string | null;
    casting?: { actionAmount?: number } | null;
}): ActionCost => ({
    kind:
        spell.cost === 'reaction'
            ? 'reaction'
            : spell.cost === 'bonusAction'
              ? 'minor'
              : 'main',
    use: 'spell',
    amount: spell.casting?.actionAmount,
});

export const costOfAbility = (
    ability: Pick<ResolvedAbility, 'trigger' | 'source' | 'actionAmount'>
): ActionCost => ({
    kind: ability.trigger.event === 'bonusAction' ? 'minor' : 'main',
    use: ability.source.type === 'artifact' ? 'item' : 'ability',
    amount: ability.actionAmount,
});

export const costOfControl = (by: 'action' | 'bonusAction'): ActionCost => ({
    kind: by === 'action' ? 'main' : 'minor',
    use: 'control',
});

/** A base without a bonus action makes the second attack out of the attack itself */
export const secondAttackCost = (rules: Ruleset): ActionCost =>
    actionEconomyOf(rules).bonusAction
        ? { kind: 'minor', use: 'secondAttack' }
        : ATTACK_COST;
