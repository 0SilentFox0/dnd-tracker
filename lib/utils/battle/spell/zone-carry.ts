import {
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { nearestStandable } from '@/lib/utils/battle/grid/occupancy';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

export function tagCarried(
    ps: BattleParticipant[],
    targetId: string,
    known: BattleParticipant['battleData']['activeEffects'],
    zoneId: string
): BattleParticipant[] {
    const t = ps.find((p) => p.basicInfo.id === targetId);

    if (!t) return ps;

    const effects = t.battleData.activeEffects.map((e) =>
        known.includes(e) || e.carriedByZone ? e : { ...e, carriedByZone: zoneId }
    );

    return replaceParticipant(ps, {
        ...t,
        battleData: { ...t.battleData, activeEffects: effects },
    });
}

/** Effects the cast itself put on creatures (not yet tagged) are carried by the zone it created */
export function tagCastCarried(
    after: BattleParticipant[],
    before: BattleParticipant[],
    targetIds: string[],
    zoneId: string
): BattleParticipant[] {
    return targetIds.reduce((ps, id) => {
        const prior = before.find((p) => p.basicInfo.id === id);

        return prior
            ? tagCarried(ps, id, prior.battleData.activeEffects, zoneId)
            : ps;
    }, after);
}

/** Bearers of a carrying zone's effects move by the same vector as the zone */
export function carryParticipants(
    map: BattleMapConfig,
    ps: BattleParticipant[],
    zoneId: string,
    from: GridPoint,
    to: GridPoint
): BattleParticipant[] {
    const dx = to.x - from.x;

    const dy = to.y - from.y;

    let next = ps;

    for (const p of ps) {
        const at = p.battleData.position;

        if (
            !at ||
            !isActive(p) ||
            !p.battleData.activeEffects.some((e) => e.carriedByZone === zoneId)
        )
            continue;

        const cell = nearestStandable(map, next, p, {
            x: at.x + dx,
            y: at.y + dy,
        });

        if (!cell) continue;

        next = replaceParticipant(next, {
            ...p,
            battleData: { ...p.battleData, position: cell },
        });
    }

    return next;
}
