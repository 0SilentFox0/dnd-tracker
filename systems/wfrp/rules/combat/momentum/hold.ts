import { editionOf } from '../../edition';
import { wfrpExt, type WfrpRulesRef } from '../../extensions';
import { ATTACK_SLOT, type SceneMomentum } from '../../slots';
import { wfrpState, withWfrpState } from '../../state';
import { hasTalent } from '../../traits/talents';

import { AttackType } from '@/lib/constants/battle';
import { canPay, type Ruleset, withAttacksLeft } from '@/lib/utils/battle/kit';
import { wfrpAttackBlocked } from '@/systems/wfrp/rules/combat/maneuvers/disarm';
import { isDistracted } from '@/systems/wfrp/rules/combat/maneuvers/trade-markers';
import type {
    BattleAttack,
    BattleParticipant,
    ParticipantSide,
} from '@/types/battle';

export const heldBy = (m: SceneMomentum, side: ParticipantSide): boolean =>
    m[side] === true;

export function settle(
    m: SceneMomentum,
    sides: { attacker: ParticipantSide; target: ParticipantSide },
    resolved: { spent: boolean; gainedBy: 'attacker' | 'defender' | null }
): { next: SceneMomentum; gained: boolean } {
    const { attacker, target } = sides;

    const heldAttacker = heldBy(m, attacker);

    const heldDefender = heldBy(m, target);

    let next: SceneMomentum = { ...m };

    if (resolved.spent) delete next[attacker];

    if (heldDefender) delete next[target];

    if (!resolved.gainedBy) return { next, gained: false };

    const winner = resolved.gainedBy === 'attacker' ? attacker : target;

    next = { [winner]: true };

    return {
        next,
        gained: !(winner === attacker ? heldAttacker : heldDefender),
    };
}

export const hasMomentum = (p: BattleParticipant): boolean =>
    wfrpState(p).momentum === true;

export const momentumBlocked = (
    p: BattleParticipant,
    rules?: WfrpRulesRef
): boolean =>
    (wfrpExt(rules).combat?.momentumBlocked ?? []).some((blocks) => blocks(p));

export const withMomentum = (
    p: BattleParticipant,
    on: boolean,
    rules?: WfrpRulesRef
): BattleParticipant =>
    hasMomentum(p) === on ||
    (on && (isDistracted(p) || momentumBlocked(p, rules)))
        ? p
        : withWfrpState(p, { momentum: on ? true : undefined });

/** Damage, an inflicted Condition or a failed melee test (p168) */
export const loseMomentum = (p: BattleParticipant): BattleParticipant =>
    withMomentum(p, false);

/** Momentum is spent on a second attack or Disengage; false when there is none to spend (p168) */
export function spendMomentum(p: BattleParticipant): BattleParticipant | null {
    return hasMomentum(p) ? loseMomentum(p) : null;
}

/** Dual Wielder: the second weapon's attack costs no Momentum (p119) */
export const dualWielderFree = (
    p: BattleParticipant,
    rules: Ruleset
): boolean =>
    editionOf(rules).actionsModel === 'canon' && hasTalent(p, 'dualWielder');

/** Furious Assault: after a melee hit the Momentum buys an extra attack without a weapon in each hand */
const furiousAssault = (p: BattleParticipant, rules: Ruleset): boolean =>
    hasTalent(p, 'furiousAssault') &&
    wfrpState(p).meleeHit === true &&
    p.battleData.attacks.some(
        (a) => a.type === AttackType.MELEE && !wfrpAttackBlocked(p, a, rules)
    );

export type SecondAttackBlocker =
    | 'none'
    | 'used'
    | 'action'
    | 'cast'
    | 'weapons';

/** One extra attack per turn (p167-168): after the main action, with melee weapons in both hands */
export function secondAttackBlocker(
    p: BattleParticipant,
    rules: Ruleset
): SecondAttackBlocker | null {
    if (!hasMomentum(p) && !dualWielderFree(p, rules)) return 'none';

    if (wfrpState(p).momentumAttack) return 'used';

    if (canPay(p, { kind: 'main', use: 'attack' }, rules)) return 'action';

    const { lastHand } = wfrpState(p);

    if (lastHand === 'cast') return 'cast';

    if (lastHand !== 'main' && lastHand !== 'off') return 'action';

    if (furiousAssault(p, rules)) return null;

    const otherHand = (a: BattleAttack) => {
        const hand = ATTACK_SLOT.read(a.system)?.hand;

        return hand !== undefined && hand !== lastHand;
    };

    return p.battleData.attacks.some(
        (a) =>
            a.type === AttackType.MELEE &&
            otherHand(a) &&
            !wfrpAttackBlocked(p, a, rules)
    )
        ? null
        : 'weapons';
}

export function grantSecondAttack(
    p: BattleParticipant,
    free = false
): BattleParticipant {
    const spent = free ? p : loseMomentum(p);

    return withAttacksLeft(
        withWfrpState(spent, { momentumAttack: true }),
        (spent.battleData.attacksLeft ?? 0) + 1
    );
}
