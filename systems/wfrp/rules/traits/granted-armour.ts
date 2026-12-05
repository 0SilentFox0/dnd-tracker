import type { HitLocation } from '../combat/constants';
import { AP_CAP } from '../equipment/constants';

import { castValueOr, collectModifiers } from '@/lib/utils/battle/kit';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';

type ArmourEffect = Extract<WfrpEffect, { kind: 'wfrpArmour' }>;

/** Best AP at a location from timed or granted `wfrpArmour` effects (spells such as a shroud or mantle) */
export function grantedApAt(
    p: BattleParticipant,
    location: HitLocation
): number {
    const { entries } = collectModifiers([p], p.basicInfo.id, {
        systemKind: 'wfrpArmour',
    });

    let best = 0;

    for (const { effect } of entries) {
        const v = (effect as ArmourEffect)[location];

        if (v === undefined) continue;

        best = Math.max(best, castValueOr(v, p, [0, AP_CAP]));
    }

    return best;
}
