import { clamp } from '@/lib/utils/common/clamp';
import type { BattleParticipant } from '@/types/battle';

/** Index of the current turn holder after the roster changed; null when they left a non-empty roster. */
export function reanchorTurnIndex(
    before: BattleParticipant[],
    after: BattleParticipant[],
    turnIndex: number
): number | null {
    if (after.length === 0) return 0;

    const currentId = before[turnIndex]?.basicInfo.id;

    if (currentId === undefined)
        return clamp(turnIndex, 0, after.length - 1);

    const at = after.findIndex((p) => p.basicInfo.id === currentId);

    return at >= 0 ? at : null;
}
