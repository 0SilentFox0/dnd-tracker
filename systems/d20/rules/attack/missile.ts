import { AttackType } from '@/lib/constants/battle';
import {
    attackKindOf,
    cellsOf,
    footprintDistance,
    gridOf,
    isOnMap,
    missileBlockedBy,
} from '@/lib/utils/battle/kit';
import type { ResolveAttackCtx } from '@/lib/utils/rules/systems/types';

const PHYSICAL = ['piercing', 'bludgeoning', 'slashing'];

const hasGroup = (
    attack: ResolveAttackCtx['attack'],
    group: 'ammunition' | 'thrown'
): boolean =>
    !!attack.traits?.some((t) => t === group) ||
    !!attack.properties?.toLowerCase().includes(group);

const thrownAtRange = ({ attack, attacker, target, map }: ResolveAttackCtx) => {
    if (!hasGroup(attack, 'thrown') || !map || !isOnMap(attacker) || !isOnMap(target))
        return false;

    const grid = gridOf(map);

    return (
        footprintDistance(cellsOf(attacker, grid), cellsOf(target, grid), grid) >
        (attack.reachCells ?? 1)
    );
};

const missileGroupOf = (ctx: ResolveAttackCtx): string | undefined => {
    const { attack } = ctx;

    if (attackKindOf(attack.type) !== AttackType.RANGED)
        return thrownAtRange(ctx) ? 'thrown' : undefined;

    if (hasGroup(attack, 'thrown')) return 'thrown';

    if (hasGroup(attack, 'ammunition')) return 'ammunition';

    // Statblock shots carry no traits: an ordinary physical ranged weapon attack is ammunition.
    return PHYSICAL.includes(attack.damageType) ? 'ammunition' : undefined;
};

/** A ranged shot with ammunition or a thrown weapon dies in a zone that blocks that missile group */
export const d20MissileBlocked = (ctx: ResolveAttackCtx): boolean =>
    missileBlockedBy(ctx.map, ctx.attacker, ctx.target, missileGroupOf(ctx));
