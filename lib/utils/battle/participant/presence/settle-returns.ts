import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    isActive,
    isEscaped,
} from '@/lib/utils/abilities/engine/core/participants';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { isFallen } from '@/lib/utils/battle/grid/occupancy';
import {
    returnCell,
    returnCellWithin,
} from '@/lib/utils/battle/grid/placement/return-cell';
import {
    isOffMap,
    offMapOf,
} from '@/lib/utils/battle/participant/presence/off-map';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

const hostGone = (host: BattleParticipant | undefined) =>
    !host ||
    !isActive(host) ||
    isOffMap(host) ||
    host.battleData.reserved === true ||
    isEscaped(host);

/** A swallowed creature whose host died, left or vanished is released with it. */
export function dropOrphanedEngulf(
    participants: BattleParticipant[]
): BattleParticipant[] {
    const orphanedEffect = (
        e: BattleParticipant['battleData']['activeEffects'][number]
    ) =>
        e.offMap?.mode === 'engulfed' &&
        hostGone(findParticipant(participants, e.offMap.hostId ?? ''));

    const orphaned = (p: BattleParticipant) =>
        p.battleData.activeEffects.some(orphanedEffect);

    if (!participants.some(orphaned)) return participants;

    return participants.map((p) =>
        orphaned(p) ? removeEffects(p, orphanedEffect).participant : p
    );
}

/** Creatures that were off the map before and no longer are come back: at their stored cell (engulfed: next to the host), else the nearest free one. */
export function settleReturns(
    before: BattleParticipant[],
    after: BattleParticipant[],
    map: BattleMapConfig | null | undefined,
    cellFeet: number
): { participants: BattleParticipant[]; messages: LogLine[] } {
    const messages: LogLine[] = [];

    let next = after;

    for (const was of before) {
        if (!isOffMap(was)) continue;

        const now = findParticipant(next, was.basicInfo.id);

        if (!now || isOffMap(now) || !map) continue;

        const state = offMapOf(was);

        const hostId = state?.mode === 'engulfed' ? state.hostId : undefined;

        // a host dismissed by this very action is still listed, but stands nowhere
        const anchor: GridPoint | undefined =
            (hostId
                ? (findParticipant(next, hostId)?.battleData.position ??
                  findParticipant(before, hostId)?.battleData.position)
                : undefined) ?? now.battleData.position;

        if (
            !anchor ||
            now.battleData.reserved ||
            isEscaped(now) ||
            isFallen(now)
        )
            continue;

        const reach = state?.regurgitate?.feet;

        const position =
            reach === undefined
                ? returnCell(map, next, now, anchor)
                : returnCellWithin(
                      map,
                      next,
                      now,
                      anchor,
                      Math.max(1, Math.floor(reach / cellFeet))
                  );

        next = next.map((p) =>
            p.basicInfo.id === now.basicInfo.id
                ? { ...p, battleData: { ...p.battleData, position } }
                : p
        );
        messages.push(
            textRef('battleLog.turn.returned', { name: now.basicInfo.name })
        );
    }

    return { participants: next, messages };
}
