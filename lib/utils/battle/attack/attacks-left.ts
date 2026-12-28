import { EffectMarker } from '@/lib/constants/battle';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import { attackSourceOf } from '@/lib/utils/battle/attack/source';
import { canPay, economyOf } from '@/lib/utils/battle/economy/access';
import { applyMainActionUsed } from '@/lib/utils/battle/participant/helpers';
import { restrictedOnly } from '@/lib/utils/battle/participant/restricted-actions';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export function attacksPerAction(
    p: BattleParticipant,
    participants: BattleParticipant[]
): number {
    const { entries } = collectModifiers(
        withSelf(participants, p),
        p.basicInfo.id,
        { stat: 'attacksPerAction' }
    );

    // Extra Attack does not stack across classes: sum within a class, take the best class.
    const perClass = new Map<string, number>();

    let other = 0;

    for (const e of entries) {
        if (e.sourceType !== 'class') other += e.flat;
        else {
            const key = JSON.stringify(e.source);

            perClass.set(key, (perClass.get(key) ?? 0) + e.flat);
        }
    }

    return hasEffectMarker(p, EffectMarker.ONE_ATTACK)
        ? 0
        : Math.max(
              0,
              Math.floor(other + Math.max(0, ...perClass.values()))
          );
}

export const hasPoolAttack = (p: BattleParticipant): boolean =>
    (p.battleData.attacksLeft ?? 0) > 0;

export const hasBoundAttack = (p: BattleParticipant): boolean =>
    (p.battleData.boundAttacks ?? []).some((b) => b.left > 0);

export const canAttackFromPool = (p: BattleParticipant): boolean =>
    hasPoolAttack(p) || hasBoundAttack(p);

/** Index of the bound entry this attack may spend, or -1 */
export function boundAttackFor(
    p: BattleParticipant,
    attack: BattleAttack
): number {
    const { attackSourceId } = attackSourceOf(attack);

    return attackSourceId
        ? (p.battleData.boundAttacks ?? []).findIndex(
              (b) => b.sourceId === attackSourceId && b.left > 0
          )
        : -1;
}

export const canAttackWithBound = (
    p: BattleParticipant,
    attack: BattleAttack
): boolean => boundAttackFor(p, attack) >= 0;

export function grantBoundAttacks(
    p: BattleParticipant,
    sourceId: string,
    n: number
): BattleParticipant {
    const list = p.battleData.boundAttacks ?? [];

    const found = list.find((b) => b.sourceId === sourceId);

    return {
        ...p,
        battleData: {
            ...p.battleData,
            boundAttacks: found
                ? list.map((b) =>
                      b === found ? { ...b, left: b.left + n } : b
                  )
                : [...list, { sourceId, left: n }],
        },
    };
}

export function spendBoundAttack(
    p: BattleParticipant,
    attack: BattleAttack
): BattleParticipant {
    const index = boundAttackFor(p, attack);

    const left = (p.battleData.boundAttacks ?? [])
        .map((b, i) => (i === index ? { ...b, left: b.left - 1 } : b))
        .filter((b) => b.left > 0);

    return {
        ...p,
        battleData: {
            ...p.battleData,
            boundAttacks: left.length ? left : undefined,
        },
    };
}

export function attackCounter(
    p: BattleParticipant,
    participants: BattleParticipant[],
    rules: Ruleset
): { n: number; m: number } | null {
    const left = p.battleData.attacksLeft ?? 0;

    const extra = attacksPerAction(p, participants);

    const m =
        1 + (left > 0 ? extra : economyOf(rules).extraStrikes(p, extra));

    if (m < 2) return null;

    return {
        n:
            left > 0
                ? Math.min(m, m - left + 1)
                : canPay(p, { kind: 'main', use: 'attack' }, rules)
                  ? 1
                  : m,
        m,
    };
}

export function spendFromPool(
    p: BattleParticipant,
    participants: BattleParticipant[],
    rules: Ruleset
): BattleParticipant {
    if (
        !hasPoolAttack(p) &&
        restrictedOnly(p, rules, { kind: 'main', use: 'attack' })
    )
        return withAttacksLeft(applyMainActionUsed(p, rules, 'attack'), 0);

    return hasPoolAttack(p)
        ? {
              ...p,
              battleData: {
                  ...p.battleData,
                  attacksLeft: (p.battleData.attacksLeft ?? 0) - 1,
              },
          }
        : withAttacksLeft(
              applyMainActionUsed(p, rules, 'attack'),
              economyOf(rules).extraStrikes(
                  p,
                  attacksPerAction(p, participants)
              )
          );
}

export function withAttacksLeft(
    p: BattleParticipant,
    attacksLeft: number
): BattleParticipant {
    return attacksLeft > 0
        ? { ...p, battleData: { ...p.battleData, attacksLeft } }
        : p;
}

export function spendAttack(
    p: BattleParticipant,
    participants: BattleParticipant[],
    attack: BattleAttack,
    rules: Ruleset
): BattleParticipant {
    const next = canAttackWithBound(p, attack)
        ? spendBoundAttack(p, attack)
        : spendFromPool(p, participants, rules);

    return (
        ruleSystemOf(rules).combat.secondaryAttack?.arm(next, attack) ?? next
    );
}
