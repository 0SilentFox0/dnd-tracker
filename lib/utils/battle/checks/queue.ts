import { takesTurn } from '@/lib/utils/abilities/engine/core/participants';
import type { BattleParticipant } from '@/types/battle';
import type { PendingCheck } from '@/types/battle-checks';

export type { PendingCheck };

/** Per participant; an entry over the limit is not added, the log says so */
export const MAX_PENDING_CHECKS = 10;

export function openChecksOf(p: BattleParticipant): readonly PendingCheck[] {
    // round 0: a sleeper woken later still answers, only the gone and the downed do not
    return takesTurn(p, Number.MAX_SAFE_INTEGER)
        ? (p.battleData.pendingChecks ?? [])
        : [];
}

export const hasOpenChecks = (ps: readonly BattleParticipant[]): boolean =>
    ps.some((p) => openChecksOf(p).length > 0);
