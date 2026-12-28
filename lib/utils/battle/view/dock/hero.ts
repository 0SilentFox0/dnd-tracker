import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import { calculateAttackBonus } from '@/lib/utils/battle/attack/bonus';
import { effectiveAttack } from '@/lib/utils/battle/attack/effective-attack';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { attackDamageParts } from '@/lib/utils/battle/damage/attack-parts';
import { averageAttackDamage } from '@/lib/utils/battle/damage/average';
import { canPay } from '@/lib/utils/battle/economy/access';
import { costOfSpell } from '@/lib/utils/battle/economy/costs';
import {
    canCastFromSlot,
    castableByGrant,
} from '@/lib/utils/battle/flows/spell/grants';
import type { PricedSpell } from '@/lib/utils/battle/spell/pay/choice';
import { canAfford } from '@/lib/utils/battle/spell/pay/reader';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';

type SpellRef = PricedSpell & { grantKey?: string };

/** A spell from an ability or an item is paid by its grant, any other by the cast resource */
export const canPayFor = (
    p: BattleParticipant,
    spell: SpellRef,
    rules: Pick<Ruleset, 'system'>
): boolean =>
    // an inline grant tile is its own grant
    !!spell.grantKey ||
    castableByGrant(p, spell.id) ||
    (canCastFromSlot(p, spell.id) && canAfford(rules, p, spell));

export function canCastBonusSpell(
    p: BattleParticipant,
    spells: (SpellRef & {
        cost?: string | null;
        casting?: { actionAmount?: number } | null;
    })[],
    rules: Ruleset
): boolean {
    return spells.some(
        (s) =>
            s.cost === 'bonusAction' &&
            canPay(p, costOfSpell(s), rules) &&
            canPayFor(p, s, rules)
    );
}

export const canCastAnySpell = (
    p: BattleParticipant,
    spells: SpellRef[],
    rules: Pick<Ruleset, 'system'>
): boolean => spells.some((s) => canPayFor(p, s, rules));

export function lastAction(log: BattleAction[]): BattleAction | null {
    for (let i = log.length - 1; i >= 0; i -= 1) {
        if (log[i].actionType !== 'end_turn') return log[i];
    }

    return null;
}

export function weaponPreview(
    p: BattleParticipant,
    base: BattleAttack,
    rules: Ruleset,
    all: BattleParticipant[]
) {
    const attack = effectiveAttack(p, base);

    const mods = collectModifiers(withSelf(all, p), p.basicInfo.id, {
        damage: { kind: attackKindOf(attack.type) },
    });

    const bonuses = mods.entries
        .filter((e) => e.percent || e.flat)
        .map((e) => ({
            label: e.label,
            percent: e.percent,
            flat: e.flat,
            icon: e.icon,
        }));

    const estimate = averageAttackDamage(p, attack, rules, all).total;

    return {
        bonuses,
        estimate,
        toHit: calculateAttackBonus(p, attack, rules, all),
        formula: attackDamageParts(p, attack, rules).formula,
    };
}
