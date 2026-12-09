import { AttackType } from '@/lib/constants/battle';
import { attackKindOf, missileBlockedBy } from '@/lib/utils/battle/kit';
import type { ResolveAttackCtx } from '@/lib/utils/rules/systems/types';

const MISSILE_GROUPS = ['ammunition', 'thrown'] as const;

const missileGroupOf = ({ attack }: ResolveAttackCtx): string | undefined =>
    attackKindOf(attack.type) === AttackType.RANGED
        ? (MISSILE_GROUPS.find(
              (g) =>
                  attack.traits?.some((t) => t === g) ||
                  attack.properties?.toLowerCase().includes(g)
          ))
        : undefined;

/** A ranged shot with ammunition or a thrown weapon dies in a zone that blocks that missile group */
export const d20MissileBlocked = (ctx: ResolveAttackCtx): boolean =>
    missileBlockedBy(ctx.map, ctx.attacker, ctx.target, missileGroupOf(ctx));
