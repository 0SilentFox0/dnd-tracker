import { AttackType } from '@/lib/constants/battle';
import type { CastTargeting } from '@/lib/utils/spells/model/schema';

export const TOUCH_FEET = 5;

export function spellAttackType(targeting: CastTargeting): AttackType {
    const range = 'range' in targeting ? targeting.range : undefined;

    return range === undefined || range <= TOUCH_FEET
        ? AttackType.MELEE
        : AttackType.RANGED;
}
