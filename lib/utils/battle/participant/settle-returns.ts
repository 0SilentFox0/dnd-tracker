import { textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    isActive,
    isEscaped,
} from '@/lib/utils/abilities/engine/core/participants';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { isFallen } from '@/lib/utils/battle/grid/occupancy';
import { returnCell } from '@/lib/utils/battle/grid/return-cell';
import { isOffMap, offMapOf } from '@/lib/utils/battle/participant/off-map';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';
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
    const orphaned = (p: BattleParticipant) =>
        p.battleData.activeEffects.some(
            (e) =>
                e.offMap?.mode === 'engulfed' &&
                hostGone(findParticipant(participants, e.offMap.hostId ?? ''))
        );

    if (!participants.some(orphaned)) return participants;

    return participants.map((p) =>
        orphaned(p)
            ? removeEffects(
                  p,
                  (e) =>
                      e.offMap?.mode === 'engulfed' &&
                      hostGone(
                          findParticipant(participants, e.offMap.hostId ?? '')
                      )
              ).participant
            : p
    );
}

/** Creatures that were off the map before and no longer are come back: at their stored cell (engulfed: next to the host), else the nearest free one. */
export function settleReturns(
    before: BattleParticipant[],
    after: BattleParticipant[],
    map: BattleMapConfig | null | undefined
): { participants: BattleParticipant[]; messages: LogLine[] } {
    const messages: LogLine[] = [];

    let next = after;

    for (const was of before) {
        if (!isOffMap(was)) continue;

        const now = findParticipant(next, was.basicInfo.id);

        if (!now || isOffMap(now) || !map) continue;

        const state = offMapOf(was);

        const host =
            state?.mode === 'engulfed' && state.hostId
                ? (findParticipant(next, state.hostId) ??
                  findParticipant(before, state.hostId))
                : undefined;

        const anchor: GridPoint | undefined =
            host?.battleData.position ?? now.battleData.position;

        if (
            !anchor ||
            now.battleData.reserved ||
            isEscaped(now) ||
            isFallen(now)
        )
            continue;

        const position = returnCell(map, next, now, anchor);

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
