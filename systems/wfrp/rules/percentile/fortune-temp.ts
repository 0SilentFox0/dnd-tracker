import { fateLeftOf } from '../combat/fate';
import type { WfrpParticipantState } from '../slots';
import { wfrpState, withWfrpState } from '../state';

import type { BattleParticipant } from '@/types/battle';

export const fortunePoolOf = (
    p: BattleParticipant,
    pool: 'fortune' | 'fate'
): number =>
    pool === 'fate' ? fateLeftOf(p) : (wfrpState(p).fortune ?? 0);

/** Takes back expired grants, never more than is still unspent */
export function expireFortune(
    p: BattleParticipant,
    round: number
): BattleParticipant | null {
    const temp = wfrpState(p).fortuneTemp;

    if (!temp?.length) return null;

    const due = temp.filter((t) => t.untilRound <= round);

    if (!due.length) return null;

    const patch: Partial<WfrpParticipantState> = {
        fortuneTemp: temp.filter((t) => t.untilRound > round),
    };

    for (const t of due) {
        const current = patch[t.pool] ?? fortunePoolOf(p, t.pool);

        patch[t.pool] = Math.max(0, current - t.n);
    }

    if (!patch.fortuneTemp?.length) patch.fortuneTemp = undefined;

    return withWfrpState(p, patch);
}
