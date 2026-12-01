import { AttackType } from '@/lib/constants/battle';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { resolveMelee } from '@/systems/wfrp/rules/combat/resolve-attack/melee';
import { resolveRanged } from '@/systems/wfrp/rules/combat/resolve-attack/ranged';
import { buildAttackSetup } from '@/systems/wfrp/rules/combat/resolve-attack/setup';

export function resolveAttackCore(ctx: ResolveAttackCtx): ResolvedAttack {
    const setup = buildAttackSetup(ctx);

    return attackKindOf(ctx.attack.type) === AttackType.RANGED
        ? resolveRanged(setup)
        : resolveMelee(setup);
}
