import { OFFHAND } from './ext-codec';
import { fitsOffHand } from './fits';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { AttackType } from '@/lib/constants/battle';
import {
    attackKindOf,
    BattleRuleError,
    blockOf,
    economyRefusal,
    hasPoolAttack,
    hasTrait,
    ruleErrorOf,
    type Ruleset,
    secondAttackCost,
} from '@/lib/utils/battle/kit';
import type {
    SecondaryAttackRules,
    TurnStateReset,
} from '@/lib/utils/rules/systems/types';
import { isFiveE, nickFree } from '@/systems/d20/rules/public';
import { OFFHAND_ERRORS } from '@/systems/offhand/constants/errors';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

/** Null when the second attack can be paid; a pooled strike pays it where the attack itself does */
function paymentBlock(p: BattleParticipant, rules: Ruleset) {
    const cost = secondAttackCost(rules);

    return cost.kind === 'main' && hasPoolAttack(p)
        ? null
        : blockOf(p, cost, rules);
}

const canPayBonus = (p: BattleParticipant, rules: Ruleset): boolean =>
    !paymentBlock(p, rules);

const isReady = (p: BattleParticipant, rules: Ruleset): boolean =>
    isFiveE(p) &&
    !!OFFHAND.of(p)?.attackedWithLight &&
    p.battleData.attacks.some(
        (a) =>
            a.hand === 'off' && (canPayBonus(p, rules) || !!nickFree(p, a, 0))
    );

function weaponError(attack: BattleAttack): string | undefined {
    if (hasTrait(attack, 'twoHanded')) return OFFHAND_ERRORS.TWO_HANDED;

    if (attackKindOf(attack.type) !== AttackType.MELEE)
        return OFFHAND_ERRORS.NOT_MELEE;

    return hasTrait(attack, 'light') ? undefined : OFFHAND_ERRORS.NOT_LIGHT;
}

export const OFF_HAND_RULES: SecondaryAttackRules = {
    allowed: isFiveE,
    fits: fitsOffHand,
    ready: isReady,
    pick: (attacks, attackId) => {
        const held = attacks.filter((a) => a.hand === 'off');

        const named = attackId
            ? held.find((a) => a.id === attackId || a.name === attackId)
            : undefined;

        return named ?? held[0];
    },
    assert: (attacker, attack, rules) => {
        const block = paymentBlock(attacker, rules);

        if (block && !nickFree(attacker, attack, 0))
            throw ruleErrorOf(
                'action_used',
                economyRefusal(
                    block,
                    API_ERRORS.BONUS_ACTION_USED,
                    secondAttackCost(rules),
                    rules
                )
            );

        const error = isReady(attacker, rules)
            ? weaponError(attack)
            : API_ERRORS.OFF_HAND_NEEDS_ATTACK;

        if (error) throw new BattleRuleError('action_rejected', error);
    },
    free: nickFree,
    arm: (p, attack) =>
        attack.hand !== 'off' &&
        attackKindOf(attack.type) === AttackType.MELEE &&
        hasTrait(attack, 'light') &&
        isFiveE(p)
            ? OFFHAND.with(p, { attackedWithLight: true })
            : p,
};

export const offHandResetState: TurnStateReset = (p, scope) =>
    scope === 'turn' && OFFHAND.of(p)?.attackedWithLight
        ? OFFHAND.with(p, undefined)
        : p;
