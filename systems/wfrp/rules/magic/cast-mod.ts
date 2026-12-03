import { collectModifiers } from '@/lib/utils/battle/kit';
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

    let sl = 0;

    for (const e of entries) {
        const effect = e.effect as CastModEffect | undefined;

        if (effect?.direction === direction) sl += effect.sl;
    }

    return sl;
}

/** Sum of `incoming` SL over every occupant of the target cells */
export function incomingCastSl(
    ps: readonly BattleParticipant[],
    targets: readonly GridPoint[] | undefined
): number {
    if (!targets?.length) return 0;

    let sl = 0;

    for (const p of ps) {
        const at = p.battleData.position;

        if (at && targets.some((t) => t.x === at.x && t.y === at.y))
            sl += wfrpCastModSl(ps, p.basicInfo.id, 'incoming');
    }

    return sl;
}
