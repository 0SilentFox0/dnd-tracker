import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';

// A shot spends the Aim bonus; any attack at another target loses it (p165)
export function withAimSpent(
    ctx: ResolveAttackCtx,
    r: ResolvedAttack
): ResolvedAttack {
    if (
        editionOf(ctx.rules).actionsModel !== 'canon' ||
        !wfrpState(ctx.attacker).aim
    )
        return r;

    return {
        ...r,
        attackerUpdate: (p) =>
            withWfrpState(r.attackerUpdate?.(p) ?? p, { aim: undefined }),
    };
}
