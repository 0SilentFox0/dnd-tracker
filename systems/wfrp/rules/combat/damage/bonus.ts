import { AttackType } from '@/lib/constants/battle';
import { attackKindOf, resolvedAbilitiesOf } from '@/lib/utils/battle/kit';
import { hasMomentum } from '@/systems/wfrp/rules/combat/momentum';
import { wfrpState } from '@/systems/wfrp/rules/state';
import { traitEntries } from '@/systems/wfrp/rules/traits/read';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export interface TalentDamage {
    value: number;
    ignorePartial: boolean;
    ignoreWeakpoints: boolean;
}

/** A talent gives its best matching bonus; separate talents stack */
export function talentDamage(
    attacker: BattleParticipant,
    attack: BattleAttack
): TalentDamage {
    const kind =
        attackKindOf(attack.type) === AttackType.MELEE ? 'melee' : 'ranged';

    const best = new Map<ResolvedAbility, number>();

    const out: TalentDamage = {
        value: 0,
        ignorePartial: false,
        ignoreWeakpoints: false,
    };

    for (const { ability, effect: e } of traitEntries(
        resolvedAbilitiesOf(attacker)
    )) {
        if (e.kind !== 'wfrpDamageBonus' || e.attack !== kind) continue;

        if (e.when === 'advantage' && !hasMomentum(attacker)) continue;

        if (e.when === 'charge' && wfrpState(attacker).moveMode !== 'charge')
            continue;

        best.set(ability, Math.max(best.get(ability) ?? 0, e.value));

        out.ignorePartial ||= !!e.ignoreFlaws?.includes('partial');

        out.ignoreWeakpoints ||= !!e.ignoreFlaws?.includes('weakpoints');
    }

    out.value = [...best.values()].reduce((sum, v) => sum + v, 0);

    return out;
}
