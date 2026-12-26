import { AttackType } from '@/lib/constants/battle';
import type { CastTargeting } from '@/lib/utils/spells/model/schema';

export const TOUCH_FEET = 5;

export function spellAttackType(targeting: CastTargeting): AttackType {
    const range = 'range' in targeting ? targeting.range : undefined;

    return range === undefined || range <= TOUCH_FEET
        ? AttackType.MELEE
        : AttackType.RANGED;
}

/** Range in feet after an extension: the multiplier skips touch, the flat addition does not */
export function extendedRangeFeet(
    range: number,
    ext: { rangeMul?: number; rangeAddFt?: number }
): number {
    const mul = range > TOUCH_FEET ? (ext.rangeMul ?? 1) : 1;

    return range * mul + (ext.rangeAddFt ?? 0);
}
