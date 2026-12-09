import { wfrpState } from '../../state';
import { traitEffectsOf } from '../../traits/read';
import { hasMomentum } from '../momentum';
import type { AttackMod, AttackModCtx } from './types';

import { resolvedAbilitiesOf } from '@/lib/utils/battle/kit';

/** `wfrpAttackModFloor` talents lift matching penalties to their floor; the best applicable floor wins */
export function applyAttackFloors(
    mods: AttackMod[],
    { ctx, kind }: AttackModCtx
): AttackMod[] {
    const { attacker, target } = ctx;

    const advantaged =
        hasMomentum(attacker) || mods.some((m) => (m.advantage ?? 0) > 0);

    const aimed = wfrpState(attacker).aim?.targetId === target.basicInfo.id;

    const floors = traitEffectsOf(
        resolvedAbilitiesOf(attacker),
        'wfrpAttackModFloor'
    ).filter(
        (e) =>
            e.attack === kind &&
            (e.when === undefined ||
                (e.when === 'advantage' ? advantaged : aimed))
    );

    if (floors.length === 0) return mods;

    return mods.map((m) => {
        if (m.sl >= 0) return m;

        const best = Math.max(
            m.sl,
            ...floors
                .filter((f) => (f.keys as readonly string[]).includes(m.key))
                .map((f) => f.floor)
        );

        return best === m.sl ? m : { ...m, sl: best };
    });
}
