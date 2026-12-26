import { wfrpState, withWfrpState } from '../state';
import { REGEN_CRIT_ROLL, REGEN_REVIVE_FROM } from './constants';

import {
    critWoundsOf,
    healCritWounds,
} from '@/systems/wfrp/rules/combat/crit/critical';
import type { BattleParticipant } from '@/types/battle';

export const withFireWounds = (
    p: BattleParticipant,
    amount: number
): BattleParticipant =>
    amount > 0
        ? withWfrpState(p, {
              fireWounds: (wfrpState(p).fireWounds ?? 0) + amount,
          })
        : p;

/** Regeneration never lifts Wounds above the maximum less what fire took (p358) */
export const regenCeiling = (p: BattleParticipant): number =>
    Math.max(0, p.combatStats.maxHp - (wfrpState(p).fireWounds ?? 0));

/** One Regeneration step on a d10 (p358): Wounds back, and on a 10 a Critical Wound heals */
export function regenerateOnRoll(
    p: BattleParticipant,
    roll: number
): { participant: BattleParticipant; healed: number; critHealed: boolean } {
    const current = p.combatStats.currentHp;

    const gain = current > 0 ? roll : roll >= REGEN_REVIVE_FROM ? 1 : 0;

    const hp = Math.max(current, Math.min(regenCeiling(p), current + gain));

    const hpDone: BattleParticipant =
        hp === current
            ? p
            : { ...p, combatStats: { ...p.combatStats, currentHp: hp } };

    const critHealed = roll === REGEN_CRIT_ROLL && critWoundsOf(p) > 0;

    return {
        // an amputation goes too, unlike other healing: kept as it was, not checked against the book
        participant: critHealed
            ? healCritWounds(hpDone, 1, { regrows: true })
            : hpDone,
        healed: hp - current,
        critHealed,
    };
}
