import { findFlags, findFlagsMany } from './collect-modifiers';

import type { BattleParticipant } from '@/types/battle';

export function healFlagsOf(
    ps: BattleParticipant[],
    id: string
): { maximize: boolean; blocked: boolean } {
    const f = findFlagsMany(ps, id, ['healMaximize', 'noHealing']);

    return { maximize: f.healMaximize.length > 0, blocked: f.noHealing.length > 0 };
}

export const maxHpLocked = (ps: BattleParticipant[], id: string): boolean =>
    findFlags(ps, id, 'maxHpLock').length > 0;
