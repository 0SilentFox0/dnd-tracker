import { AttackType } from '@/lib/constants/battle';
import type { UnitAttack } from '@/types/content/units';

const FIVE_FEET = /^5\s*(\u0444\u0442|ft)/i;

const DEFAULT_TARGETS = 3;

/** The stored kind; an attack without one is ranged when it reaches past five feet */
export const attackKindShown = ({ type, range }: UnitAttack): AttackType =>
    type ??
    (range && !FIVE_FEET.test(range) ? AttackType.RANGED : AttackType.MELEE);

export const attackTargets = ({ maxTargets }: UnitAttack): number =>
    maxTargets ?? DEFAULT_TARGETS;

/** Damage percent of every target of an area attack; a target without its own share gets an even one */
export function damageShares(attack: UnitAttack): number[] {
    const count = attackTargets(attack);

    return Array.from(
        { length: count },
        (_, i) => attack.damageDistribution?.[i] ?? Math.round(100 / count)
    );
}
