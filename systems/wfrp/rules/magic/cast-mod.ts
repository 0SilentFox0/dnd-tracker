import { castValueOr, collectModifiers } from '@/lib/utils/battle/kit';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle-grid';

type CastModEffect = Extract<WfrpEffect, { kind: 'wfrpCastMod' }>;

export function wfrpCastModSl(
    ps: readonly BattleParticipant[],
    id: string,
    direction: CastModEffect['direction']
): number {
    const { entries } = collectModifiers([...ps], id, {
        systemKind: 'wfrpCastMod',
    });

    const bearer = ps.find((p) => p.basicInfo.id === id);

    let sl = 0;

    for (const e of entries) {
        const effect = e.effect as CastModEffect | undefined;

        if (effect?.direction === direction)
            sl += bearer ? castValueOr(effect.sl, bearer, [-6, 6]) : 0;
    }

    return sl;
}

/** The strongest `incoming` SL among the occupants of the cast area (a ward stacks neither per bearer nor per cell) */
export function incomingCastSl(
    ps: readonly BattleParticipant[],
    area: {
        occupants?: readonly string[];
        targets?: readonly GridPoint[];
    }
): number {
    const { occupants, targets } = area;

    const inside = occupants
        ? ps.filter((p) => occupants.includes(p.basicInfo.id))
        : ps.filter((p) => {
              const at = p.battleData.position;

              return (
                  at && targets?.some((t) => t.x === at.x && t.y === at.y)
              );
          });

    let strongest = 0;

    for (const p of inside) {
        const sl = wfrpCastModSl(ps, p.basicInfo.id, 'incoming');

        if (Math.abs(sl) > Math.abs(strongest)) strongest = sl;
    }

    return strongest;
}
