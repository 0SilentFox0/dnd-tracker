import type { BattleSceneData } from '@/lib/hooks/battle/types';
import type { StrikeRiderEffect } from '@/lib/utils/abilities/schema';
import { ammoStatus } from '@/lib/utils/battle/ammo';
import type { AttackFlowState } from '@/lib/utils/battle/flows';
import { shownAttackKind } from '@/lib/utils/battle/grid/reach/attack-reach';
import { canSeeExactStats } from '@/lib/utils/battle/view';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AttackRiderOffer } from '@/lib/utils/rules/systems/types/attack-hooks';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export const riderView = (
    offer: AttackRiderOffer | null | undefined,
    chosen: readonly StrikeRiderEffect[] | undefined
) =>
    offer && {
        options: offer.options.map((o) => ({
            ...o,
            effect: o.effect as StrikeRiderEffect,
            selected: !!chosen?.includes(o.effect as StrikeRiderEffect),
        })),
        maxEffects: offer.maxEffects,
        sneakDice: offer.sneakDice,
    };

export const ammoView = (
    attacker: BattleParticipant | null,
    attacks: readonly BattleAttack[]
) =>
    attacker
        ? Object.fromEntries(
              attacks.flatMap((a) =>
                  a.id && a.ammo?.capacity
                      ? [
                            [
                                a.id,
                                {
                                    status: ammoStatus(attacker, a),
                                    left:
                                        attacker.battleData.ammo?.[a.id] ??
                                        a.ammo.capacity,
                                    capacity: a.ammo.capacity,
                                },
                            ] as const,
                        ]
                      : []
              )
          )
        : {};

/** What a server-judged system tells before the roll: the target number of the attack and of each weapon */
/** What the wizard shows about the aimed targets: the kind of the attack and whether reach is checked */
export function aimView(
    { battle }: BattleSceneData,
    attacker: BattleParticipant | null,
    attack: BattleAttack | null,
    { strikes, index, targetIds }: AttackFlowState
) {
    const byId = (id: string) =>
        battle.initiativeOrder.find((p) => p.basicInfo.id === id);

    return {
        attackKind: shownAttackKind(
            attacker ?? undefined,
            attack ?? undefined,
            byId(strikes[index]?.targetId ?? targetIds[0] ?? ''),
            battle.map,
            battle.rules
        ),
        reachChecked:
            !!battle.map &&
            !!attacker?.battleData.position &&
            targetIds.every((id) => !!byId(id)?.battleData.position),
    };
}

export function judgedTargets(
    attacker: BattleParticipant | null,
    attack: BattleAttack | null,
    attacks: readonly BattleAttack[],
    rules: Ruleset
): {
    target: { label: LogLine; target: number } | null;
    weaponTargets: Record<string, number | undefined>;
} {
    const { attackTarget } = ruleSystemOf(rules).combat;

    if (!attacker) return { target: null, weaponTargets: {} };

    return {
        target: attack
            ? (attackTarget?.(attacker, attack, rules) ?? null)
            : null,
        weaponTargets: Object.fromEntries(
            attacks.map((a) => [
                a.id ?? a.name,
                attackTarget?.(attacker, a, rules)?.target,
            ])
        ),
    };
}

/** The outcome of a hit is a guess while the viewer cannot see the numbers of its target */
export const hitsUnknownDefense = (
    strikes: AttackFlowState['strikes'],
    order: readonly BattleParticipant[],
    viewer: BattleSceneData['viewer']
): boolean =>
    strikes.some((s) => {
        const target = order.find((p) => p.basicInfo.id === s.targetId);

        return (
            (s.outcome === 'hit' || s.outcome === 'crit') &&
            !!target &&
            !canSeeExactStats(target, viewer)
        );
    });
