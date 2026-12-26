import {
    takesTurn,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import type { BattleParticipant } from '@/types/battle';
import type {
    PendingCheck,
    PendingEntry,
    PendingStrike,
} from '@/types/battle/checks';

export type { PendingCheck, PendingEntry, PendingStrike };

/** Per participant; an entry over the limit is not added, the log says so */
export const MAX_PENDING_CHECKS = 10;

export function openChecksOf(p: BattleParticipant): readonly PendingEntry[] {
    // round 0: a sleeper woken later still answers, only the gone and the downed do not
    return takesTurn(p, Number.MAX_SAFE_INTEGER)
        ? (p.battleData.pendingChecks ?? [])
        : [];
}

export const hasOpenChecks = (ps: readonly BattleParticipant[]): boolean =>
    ps.some((p) => openChecksOf(p).length > 0);

export function withoutEntry(
    ps: BattleParticipant[],
    holderId: string,
    entryId: string
): BattleParticipant[] {
    return updateParticipant(ps, holderId, (p) => {
        const rest = p.battleData.pendingChecks?.filter(
            (c) => c.id !== entryId
        );

        return {
            ...p,
            battleData: {
                ...p.battleData,
                pendingChecks: rest?.length ? rest : undefined,
            },
        };
    });
}
