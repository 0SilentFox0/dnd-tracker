import type { AttackRequest, ValidatedAttackRequest } from './request';

import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { BattleRuleError } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { rollDie } from '@/lib/utils/common/dice';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export function damageFractions(
    targets: BattleParticipant[],
    attack: BattleAttack,
    multi: { volley: boolean; falloff: number }
): number[] {
    if (multi.volley)
        return targets.map((_, i) => (i === 0 ? 1 : multi.falloff));

    const even = () => targets.map(() => 1 / targets.length);

    const dist = attack.damageDistribution;

    if (
        !dist ||
        dist.length !== targets.length ||
        !dist.every((n) => typeof n === 'number' && n >= 0 && n <= 100)
    )
        return even();

    const sum = dist.reduce((a, b) => a + b, 0);

    return sum > 0 ? dist.map((p) => p / sum) : even();
}

export function strikeRoll(
    data: AttackRequest,
    request: Pick<ValidatedAttackRequest, 'singleRoll' | 'usePerTargetRolls'>,
    strike: { index: number; chosenAt: number; expanded: boolean },
    rng: Rng,
    max = 20
): { value: number; serverRolled: boolean } {
    const { singleRoll, usePerTargetRolls } = request;

    const sent = strike.expanded
        ? usePerTargetRolls && strike.chosenAt >= 0
            ? data.attackRolls?.[strike.chosenAt]
            : singleRoll
        : usePerTargetRolls && data.attackRolls
          ? data.attackRolls[strike.index]
          : singleRoll;

    const serverRolled = strike.expanded && sent == null;

    const d20 = serverRolled ? rollDie(max, rng) : sent;

    if (d20 == null || d20 < 1 || d20 > max) {
        throw new BattleRuleError('action_rejected', REJECT.badStrikeRoll, {
            target: strike.index + 1,
        });
    }

    return { value: d20, serverRolled };
}

export interface StrikeDice {
    rolls: number[];
    serverRolled: number[] | null;
}

/** `pooled`: every strike deals the whole pool (then split between the targets) instead of its own set */
export function damageDiceCursor(
    sent: number[],
    dice: { slots: number[]; pooled: boolean },
    rng: Rng
) {
    const { slots, pooled } = dice;

    let used = 0;

    return {
        next(): StrikeDice {
            if (pooled) return { rolls: sent, serverRolled: null };

            const own = sent.slice(used, used + slots.length);

            if (own.length >= slots.length)
                return { rolls: own, serverRolled: null };

            const extra = slots
                .slice(own.length)
                .map((sides) => rollDie(sides, rng));

            return { rolls: [...own, ...extra], serverRolled: extra };
        },
        hit(doubled = false) {
            used += doubled ? 2 * slots.length : slots.length;
        },
        used: () => used,
    };
}
