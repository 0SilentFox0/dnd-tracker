import { wfrpState } from '../../state';
import { isBiggerThan } from '../../traits/size';
import { hasTalent } from '../../traits/talents';
import { hasMomentum, withMomentum } from './hold';

import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';

/** Slayer and Reversal keep or hand out the defender's Momentum after an opposed melee test */
export function withTalentMomentum(
    r: ResolvedAttack,
    ctx: ResolveAttackCtx,
    defenderPassed: boolean
): ResolvedAttack {
    const { attacker, target } = ctx;

    const slayer =
        hasTalent(target, 'slayer') &&
        wfrpState(attacker).moveMode === 'charge' &&
        isBiggerThan(attacker, target);

    const reversal = hasTalent(target, 'reversal') && defenderPassed;

    if (!slayer && !reversal) return r;

    return {
        ...r,
        targetUpdate: (p) => {
            const held = hasMomentum(p);

            const next = r.targetUpdate?.(p) ?? p;

            const kept =
                reversal && held ? withMomentum(next, true, ctx.rules) : next;

            return slayer ? withMomentum(kept, true, ctx.rules) : kept;
        },
    };
}
