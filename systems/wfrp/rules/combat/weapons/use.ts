import { weaponEffectsOf, withEffectQualities } from './refs';

import { AttackType } from '@/lib/constants/battle';
import { attackKindOf } from '@/lib/utils/battle/kit';
import { isInFighting } from '@/systems/wfrp/rules/combat/maneuvers/trade-markers';
import { participantChars } from '@/systems/wfrp/rules/combat/participant';
import {
    canonGroupUse,
    type GroupUse,
} from '@/systems/wfrp/rules/edition/group-use';
import type { QualityRef } from '@/systems/wfrp/rules/equipment/qualities';
import { REACH_RANK } from '@/systems/wfrp/rules/equipment/weapon-profile';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import { hasTalent } from '@/systems/wfrp/rules/traits/talents';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const SHORT_BLADE = /dagger|knife/i;

/** Dual Wielder: with two weapons in hand a Dagger or Knife gains Parry (p119) */
function dualWieldParry(
    wielder: BattleParticipant,
    attack: BattleAttack
): boolean {
    if (
        attack.type !== AttackType.MELEE ||
        !SHORT_BLADE.test(attack.name) ||
        !hasTalent(wielder, 'dualWielder')
    )
        return false;

    const hands = new Set(
        wielder.battleData.attacks.flatMap((a) => {
            const hand = ATTACK_SLOT.read(a.system)?.hand;

            return a.type === AttackType.MELEE && hand ? [hand] : [];
        })
    );

    return hands.has('main') && hands.has('off');
}

export type WeaponUse = GroupUse & {
    refs: { qualities: QualityRef[]; flaws: QualityRef[] };
};

/** Canon gear: qualities and flaws a wielder can actually use, given their Advances in the weapon group (p300) */
export function canonWeaponUse(
    wielder: BattleParticipant,
    attack: BattleAttack,
    participants?: readonly BattleParticipant[]
): WeaponUse {
    const slot = ATTACK_SLOT.read(attack.system);

    const use = canonGroupUse(
        participantChars(wielder),
        attackKindOf(attack.type) === AttackType.RANGED ? 'ranged' : 'melee',
        slot?.group
    );

    const improvised =
        isInFighting(wielder) &&
        !!slot?.reach &&
        REACH_RANK[slot.reach] > REACH_RANK.short;

    const flaws = [
        ...(slot?.flaws ?? []),
        ...(improvised
            ? [{ key: 'unbalanced' as const }, { key: 'undamaging' as const }]
            : []),
    ];

    const qualities = withEffectQualities(
        use.noQualities ? [] : (slot?.qualities ?? []),
        weaponEffectsOf(wielder, attack, participants)
    );

    return {
        ...use,
        refs: {
            qualities: dualWieldParry(wielder, attack)
                ? [...qualities, { key: 'parry' as const }]
                : qualities,
            flaws: [
                ...flaws,
                ...use.extraFlaws.filter(
                    (e) => !flaws.some((f) => f.key === e.key)
                ),
            ],
        },
    };
}
