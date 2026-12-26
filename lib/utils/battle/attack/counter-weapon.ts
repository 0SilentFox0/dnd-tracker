import { getDisabledAttackKinds } from './disabled-attacks';

import { AttackType, EffectMarker } from '@/lib/constants/battle';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import {
    findParticipant,
    isActive,
    withSelf,
} from '@/lib/utils/abilities/engine/core/participants';
import { counterBlockFlags } from '@/lib/utils/battle/action-types';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { CriticalEffect } from '@/types/battle/crits';

export interface CounterWeaponInput {
    participants: BattleParticipant[];
    attackerId: string;
    defenderId: string;
    /** The strike being answered */
    attack: Pick<BattleAttack, 'type'>;
    criticalEffect?: CriticalEffect;
    provoked?: boolean;
}

type FlagName = Parameters<typeof findFlags>[2];

const kindOf = (a: Pick<BattleAttack, 'type'>): AttackType => attackKindOf(a.type);

function weaponFor(
    defender: BattleParticipant,
    participants: BattleParticipant[],
    kind: AttackType
): { attack: BattleAttack; bonusPercent: number } | null {
    const flags = findFlags(
        withSelf(participants, defender),
        defender.basicInfo.id,
        'counterAttack'
    );

    if (
        kind === AttackType.RANGED &&
        !flags.some((f) => f.attackKinds.includes(AttackType.RANGED))
    )
        return null;

    if (getDisabledAttackKinds(defender)[kind]) return null;

    const attack = defender.battleData.attacks.find((a) => kindOf(a) === kind);

    return attack
        ? {
              attack,
              bonusPercent: flags.reduce((sum, f) => sum + f.bonusPercent, 0),
          }
        : null;
}

/** The weapon the defender would answer with; null when no strike back is possible */
export function counterWeapon(
    input: CounterWeaponInput
): { attack: BattleAttack; bonusPercent: number } | null {
    const { participants, attackerId, defenderId, provoked } = input;

    if (input.criticalEffect?.effect.type === 'ignore_reactions') return null;

    const defender = findParticipant(participants, defenderId);

    const attacker = findParticipant(participants, attackerId);

    if (!defender || !attacker || !isActive(defender) || !isActive(attacker))
        return null;

    const room = withSelf(participants, attacker);

    if (
        counterBlockFlags().some(
            (flag) =>
                findFlags(room, attackerId, flag as FlagName).length > 0
        )
    )
        return null;

    if (provoked && hasEffectMarker(defender, EffectMarker.NO_REACTION))
        return null;

    return weaponFor(defender, participants, kindOf(input.attack));
}

