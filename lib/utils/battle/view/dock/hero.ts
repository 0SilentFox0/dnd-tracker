import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import { calculateAttackBonus } from '@/lib/utils/battle/attack/bonus';
import { effectiveAttack } from '@/lib/utils/battle/attack/effective-attack';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { attackDamageParts } from '@/lib/utils/battle/damage/attack-parts';
import { averageAttackDamage } from '@/lib/utils/battle/damage/average';
import {
    canCastFromSlot,
    castableByGrant,
} from '@/lib/utils/battle/flows/spell/grants';
import { castSpendsSlot } from '@/lib/utils/battle/spell/source/picks-slot';
import { spellSlotLeft } from '@/lib/utils/battle/spell/source/slot';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';

type SpellRef = { id: string; level: number };

/** A spell from an ability or an item is paid by its grant, any other by a slot */
const canPayFor = (
    p: BattleParticipant,
    { id, level }: SpellRef,
    rules: Pick<Ruleset, 'system'>
): boolean =>
    castableByGrant(p, id) ||
    (canCastFromSlot(p, id) &&
        (!castSpendsSlot(level, rules) || spellSlotLeft(p, level) > 0));

export function canCastBonusSpell(
    p: BattleParticipant,
    spells: (SpellRef & { cost?: string | null })[],
    rules: Pick<Ruleset, 'system'>
): boolean {
    if (p.actionFlags.hasUsedBonusAction) return false;

    return spells.some(
        (s) => s.cost === 'bonusAction' && canPayFor(p, s, rules)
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
